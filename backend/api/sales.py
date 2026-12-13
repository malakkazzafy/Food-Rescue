from datetime import date as Date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import config
from api.deps import require_key, row
from database.db import get_db
from models.schemas import ActualSubmission
from models.tables import ActualSurplus, DonationRequest, FoodItem, HistoricalSale, Prediction, Restaurant
from services.eligibility import check_eligibility
from services.planning import planned_items

router = APIRouter(prefix="/sales", tags=["sales"], dependencies=[Depends(require_key)])


@router.get("/history")
def history(restaurant_id: str | None = None, food_id: str | None = None, date_from: Date | None = None,
            date_to: Date | None = None, limit: int = 500, db: Session = Depends(get_db)):
    q = db.query(HistoricalSale)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    if food_id:
        q = q.filter_by(food_id=food_id)
    if date_from:
        q = q.filter(HistoricalSale.date >= date_from)
    if date_to:
        q = q.filter(HistoricalSale.date <= date_to)
    return [row(h) for h in q.order_by(HistoricalSale.date.desc()).limit(min(limit, 5000))]


@router.get("/planned-production")
def planned(date: Date, restaurant_id: str | None = None, db: Session = Depends(get_db)):
    """Ready-to-send items for the ML API (WF1)."""
    return {"items": planned_items(db, date, restaurant_id)}


@router.post("/actual")
def submit_actual(body: ActualSubmission, db: Session = Depends(get_db)):
    """Restaurant submits real production + sales for a shift (WF3). Idempotent per restaurant+food+date+shift."""
    if not db.get(Restaurant, body.restaurant_id):
        raise HTTPException(404, "restaurant not found")
    out = []
    for it in body.items:
        food = db.get(FoodItem, it.food_id)
        if not food or food.restaurant_id != body.restaurant_id:
            raise HTTPException(422, f"{it.food_id} does not belong to {body.restaurant_id}")
        if it.quantity_sold > it.quantity_produced:
            raise HTTPException(422, f"{it.food_id}: quantity_sold cannot exceed quantity_produced")
        storage = it.storage_conditions or food.default_storage
        remaining = it.quantity_produced - it.quantity_sold
        try:
            prep, deadline, eligible, reason = check_eligibility(db, body.date, body.shift, storage, remaining)
        except ValueError as e:
            raise HTTPException(422, str(e))
        pred = db.query(Prediction).filter_by(restaurant_id=body.restaurant_id, food_id=it.food_id, date=body.date, shift=body.shift).first()
        vals = dict(quantity_produced=it.quantity_produced, quantity_sold=it.quantity_sold, actual_surplus=remaining,
                    storage_conditions=storage, prep_time=prep, safe_distribution_deadline=deadline, is_eligible=eligible,
                    ineligible_reason=reason, predicted_surplus=pred.expected_surplus if pred else None,
                    prediction_error=remaining - pred.expected_surplus if pred else None,
                    flagged=bool(pred and abs(remaining - pred.expected_surplus) >= config.FLAG_DIFF_MEALS))
        x = db.query(ActualSurplus).filter_by(restaurant_id=body.restaurant_id, food_id=it.food_id, date=body.date, shift=body.shift).first()
        if x:
            if db.query(DonationRequest).filter_by(actual_surplus_id=x.id).count() and (
                    x.actual_surplus != remaining or x.storage_conditions != storage):
                raise HTTPException(409, f"{it.food_id}: donations already exist for this shift; cannot change its surplus")
            for k, v in vals.items():
                setattr(x, k, v)
        else:
            x = ActualSurplus(restaurant_id=body.restaurant_id, food_id=it.food_id, date=body.date, shift=body.shift, **vals)
            db.add(x)
        out.append(x)
    db.commit()
    return {"count": len(out), "total_actual_surplus": sum(x.actual_surplus for x in out),
            "total_eligible_surplus": sum(x.actual_surplus for x in out if x.is_eligible), "items": [row(x) for x in out]}


@router.get("/actual")
def list_actual(date: Date, restaurant_id: str | None = None, eligible_only: bool = False, db: Session = Depends(get_db)):
    q = db.query(ActualSurplus).filter_by(date=date)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    if eligible_only:
        q = q.filter(ActualSurplus.is_eligible.is_(True), ActualSurplus.actual_surplus > 0)
    return [row(x) for x in q.order_by(ActualSurplus.restaurant_id, ActualSurplus.food_id, ActualSurplus.shift)]
