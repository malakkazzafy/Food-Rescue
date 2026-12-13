from datetime import date as Date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from api.deps import require_key, row
from database.db import get_db
from models.schemas import AvailabilityIn
from models.tables import Charity, CharityAvailability, CharityRequirement, Distance, FoodItem
from services.matching import suitable_for_expected

router = APIRouter(prefix="/charities", tags=["charities"], dependencies=[Depends(require_key)])


def _view(db, c):
    return {**row(c), "accepted_categories": [r.food_category for r in db.query(CharityRequirement).filter_by(charity_id=c.charity_id)]}


@router.get("")
def charities(db: Session = Depends(get_db)):
    return [_view(db, c) for c in db.query(Charity).order_by(Charity.charity_id)]


@router.get("/availability")
def availability(date: Date, db: Session = Depends(get_db)):
    return [row(a) for a in db.query(CharityAvailability).filter_by(date=date)]


@router.get("/distances")
def distances(restaurant_id: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Distance)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    return [row(d) for d in q]


@router.get("/suitable")
def suitable(restaurant_id: str, food_id: str, date: Date, quantity: int = 1, db: Session = Depends(get_db)):
    """WF2: charities that could take expected surplus (category, capacity, distance)."""
    if not db.get(FoodItem, food_id):
        raise HTTPException(404, "food item not found")
    return suitable_for_expected(db, restaurant_id, food_id, date, quantity)


@router.get("/{charity_id}")
def charity(charity_id: str, db: Session = Depends(get_db)):
    c = db.get(Charity, charity_id)
    if not c:
        raise HTTPException(404, "charity not found")
    return _view(db, c)


@router.post("/{charity_id}/availability")
def set_availability(charity_id: str, body: AvailabilityIn, db: Session = Depends(get_db)):
    """WF2: save the charity's morning answer (upsert per charity+date)."""
    if not db.get(Charity, charity_id):
        raise HTTPException(404, "charity not found")
    a = db.query(CharityAvailability).filter_by(charity_id=charity_id, date=body.date).first()
    if a:
        a.status, a.available_capacity, a.note = body.status, body.available_capacity, body.note
    else:
        a = CharityAvailability(charity_id=charity_id, **body.model_dump())
        db.add(a)
    db.commit()
    return row(a)
