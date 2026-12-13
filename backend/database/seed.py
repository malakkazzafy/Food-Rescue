"""Load the Phase-1 CSVs into the database.  Run: python -m database.seed  (add --reset to reload)"""
import csv
import sys
from datetime import date, datetime
import config
from database.db import Base, SessionLocal, engine
from models import tables as t

D = config.DATA_DIR


def _csv(*parts):
    path = D.joinpath(*parts)
    if not path.exists():
        raise FileNotFoundError(f"Missing {path} (set DATA_DIR to your project's data folder)")
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _bool(v):
    return str(v).strip().lower() in ("true", "1", "yes")


def seed(db, reset=False):
    if reset:
        for tbl in reversed(Base.metadata.sorted_tables):
            db.execute(tbl.delete())
        db.commit()
    db.add_all([t.Restaurant(restaurant_id=r["restaurant_id"], name=r["name"], location=r["location"],
                             food_category=r["food_category"], daily_production_target=int(r["daily_production_target"]))
                for r in _csv("restaurants", "restaurants.csv")])
    db.add_all([t.FoodRule(storage_conditions=r["storage_conditions"], max_safe_hours_after_prep=int(r["max_safe_hours_after_prep"]),
                           is_eligible_default=_bool(r["is_eligible_default"]), notes=r["notes"])
                for r in _csv("food_rules", "food_eligibility_rules.csv")])
    db.flush()
    db.add_all([t.FoodItem(food_id=r["food_id"], restaurant_id=r["restaurant_id"], food_item=r["food_item"],
                           food_category=r["food_category"], selling_price=int(r["selling_price"]),
                           default_storage=r["default_storage"]) for r in _csv("restaurants", "food_items.csv")])
    for r in _csv("charities", "charities.csv"):
        db.add(t.Charity(charity_id=r["charity_id"], name=r["name"], location=r["location"],
                         max_capacity_meals=int(r["max_capacity_meals"]), pickup_start=r["pickup_start"],
                         pickup_end=r["pickup_end"], priority_score=float(r["priority_score"]),
                         email=r.get("email"), telegram_chat_id=r.get("telegram_chat_id")))
        for cat in r["accepted_categories"].split(";"):
            db.add(t.CharityRequirement(charity_id=r["charity_id"], food_category=cat.strip()))
    db.flush()
    db.add_all([t.Distance(restaurant_id=r["restaurant_id"], charity_id=r["charity_id"], distance_km=float(r["distance_km"]),
                           estimated_travel_minutes=int(r["estimated_travel_minutes"]))
                for r in _csv("charities", "restaurant_charity_distances.csv")])
    db.flush()
    fmt = "%Y-%m-%d %H:%M"
    db.bulk_save_objects([t.HistoricalSale(
        restaurant_id=r["restaurant_id"], food_id=r["food_id"], date=date.fromisoformat(r["date"]), shift=r["shift"],
        quantity_produced=int(r["quantity_produced"]), quantity_sold=int(r["quantity_sold"]), day_of_week=r["day_of_week"],
        is_weekend=int(r["is_weekend"]), selling_price=int(r["selling_price"]), remaining_quantity=int(r["remaining_quantity"]),
        storage_conditions=r["storage_conditions"], is_eligible_for_donation=_bool(r["is_eligible_for_donation"]),
        prep_time=datetime.strptime(r["prep_time"], fmt), safe_distribution_deadline=datetime.strptime(r["safe_distribution_deadline"], fmt),
    ) for r in _csv("historical_sales", "historical_sales.csv")])
    db.commit()


def seed_if_empty():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.query(t.Restaurant).count() == 0:
            seed(db)
            return True
    return False


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db, reset="--reset" in sys.argv)
    print("Seeded from", D)
