"""Food-safety decisions come ONLY from food_rules (verified). Never AI-generated."""
from datetime import date as Date, datetime, time, timedelta
import config
from models.tables import Charity, FoodRule


def hm(s: str) -> time:
    h, m = s.split(":")
    return time(int(h), int(m))


def earliest_pickup(db) -> time:
    starts = [hm(c.pickup_start) for c in db.query(Charity).all()]
    return min(starts) if starts else hm(config.DEFAULT_EARLIEST_PICKUP)


def check_eligibility(db, d: Date, shift: str, storage: str, remaining: int):
    """returns (prep_time, deadline, is_eligible, reason)"""
    rule = db.get(FoodRule, storage)
    if rule is None:
        raise ValueError(f"unknown storage_conditions '{storage}'")
    prep = datetime.combine(d, time(config.PREP_HOURS[shift]))
    deadline = prep + timedelta(hours=rule.max_safe_hours_after_prep)
    if remaining <= 0:
        return prep, deadline, False, "no surplus"
    if not rule.is_eligible_default:
        return prep, deadline, False, f"storage '{storage}' is not eligible for donation"
    if deadline < datetime.combine(d, earliest_pickup(db)):
        return prep, deadline, False, "safe distribution deadline is before the earliest charity pickup"
    return prep, deadline, True, None
