from fastapi import APIRouter, Depends, HTTPException
from api.deps import require_key
from database.db import get_db
from models.tables import FoodItem, FoodRule, Restaurant
from services.common import row

router = APIRouter(tags=["restaurants & reference data"], dependencies=[Depends(require_key)])


@router.get("/restaurants")
def list_restaurants(db=Depends(get_db)):
    return [row(r) for r in db.query(Restaurant).order_by(Restaurant.restaurant_id)]


@router.get("/restaurants/{restaurant_id}")
def get_restaurant(restaurant_id: str, db=Depends(get_db)):
    r = db.get(Restaurant, restaurant_id)
    if not r:
        raise HTTPException(404, "restaurant not found")
    return {**row(r), "food_items": [row(f) for f in db.query(FoodItem).filter_by(restaurant_id=restaurant_id)]}


@router.get("/food-items")
def list_food_items(restaurant_id: str | None = None, db=Depends(get_db)):
    q = db.query(FoodItem)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    return [row(f) for f in q.order_by(FoodItem.food_id)]


@router.get("/food-rules")
def food_rules(db=Depends(get_db)):
    return [row(r) for r in db.query(FoodRule)]
