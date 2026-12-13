from datetime import date as Date
from sqlalchemy import func
from models.tables import FoodItem, HistoricalSale


def planned_items(db, d: Date, restaurant_id: str | None = None):
    """Default 'planned production' = historical average produced per (food, shift, same weekday)."""
    dow = d.strftime("%A")
    q = (db.query(HistoricalSale.restaurant_id, HistoricalSale.food_id, HistoricalSale.shift,
                  func.avg(HistoricalSale.quantity_produced))
         .filter(HistoricalSale.day_of_week == dow))
    if restaurant_id:
        q = q.filter(HistoricalSale.restaurant_id == restaurant_id)
    rows = q.group_by(HistoricalSale.restaurant_id, HistoricalSale.food_id, HistoricalSale.shift).all()
    order = {"Morning": 0, "Afternoon": 1, "Evening": 2}
    rows.sort(key=lambda r: (r[0], r[1], order[r[2]]))
    return [{"restaurant_id": r, "food_id": f, "shift": s, "date": str(d), "quantity_produced": max(1, int(round(a)))}
            for r, f, s, a in rows]
