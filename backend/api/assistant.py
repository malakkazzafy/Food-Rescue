"""Real system records for the AI assistant (it must answer from these, never invent)."""
from datetime import date as Date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from api.deps import require_key
from api.predictions import surplus_summary
from api.reports import summarize
from database.db import get_db
from models.tables import ActualSurplus, Charity, CharityAvailability, DonationRequest, FoodItem, Restaurant
from services.matching import committed_by_charity

router = APIRouter(prefix="/assistant", tags=["assistant"], dependencies=[Depends(require_key)])


@router.get("/context")
def context(date: Date, db: Session = Depends(get_db)):
    names = {f.food_id: f.food_item for f in db.query(FoodItem)}
    rests = {r.restaurant_id: r.name for r in db.query(Restaurant)}
    chs = {c.charity_id: c for c in db.query(Charity)}
    committed = committed_by_charity(db, date)
    avail = {a.charity_id: a for a in db.query(CharityAvailability).filter_by(date=date)}
    return {
        "date": date,
        "expected_surplus_by_restaurant": [{"restaurant": a["name"], "total_expected_surplus": a["total_expected_surplus"]}
                                           for a in surplus_summary(date, db)],
        "actual_surplus": [{"restaurant": rests[s.restaurant_id], "food": names[s.food_id], "shift": s.shift,
                            "actual_surplus": s.actual_surplus, "eligible": s.is_eligible, "reason": s.ineligible_reason}
                           for s in db.query(ActualSurplus).filter_by(date=date)],
        "charities": [{"name": c.name, "max_capacity": c.max_capacity_meals, "committed_today": committed.get(cid, 0),
                       "morning_answer": avail[cid].status if cid in avail else None} for cid, c in chs.items()],
        "donations": [{"id": d.id, "restaurant": rests[d.restaurant_id], "food": names[d.food_id], "charity": chs[d.charity_id].name,
                       "offered": d.offered_quantity, "accepted": d.accepted_quantity, "picked_up": d.picked_up_quantity,
                       "status": d.status, "why_selected": d.match_explanation}
                      for d in db.query(DonationRequest).filter_by(date=date)],
        "last_7_days": summarize(db, date - timedelta(days=6), date),
    }
