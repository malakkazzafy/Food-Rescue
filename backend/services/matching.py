"""Rule-based donation matching (single source of truth for WF4). AI may only EXPLAIN these results."""
from datetime import date as Date, datetime, timedelta
import config
from models.tables import (ActualSurplus, Charity, CharityAvailability, CharityRequirement, Distance,
                           DonationRequest, FoodItem, Restaurant)
from services.eligibility import hm


def committed_of(d: DonationRequest) -> int:
    if d.status == "offered":
        return d.offered_quantity
    if d.status in ("accepted", "partially_accepted", "picked_up"):
        return d.accepted_quantity or 0
    return 0   # rejected


def committed_by_charity(db, d: Date) -> dict:
    out = {}
    for x in db.query(DonationRequest).filter(DonationRequest.date == d):
        out[x.charity_id] = out.get(x.charity_id, 0) + committed_of(x)
    return out


def placed_qty(db, surplus_id: int) -> int:
    return sum(committed_of(x) for x in db.query(DonationRequest).filter_by(actual_surplus_id=surplus_id))


def _cap_limit(db, ch: Charity, d: Date):
    """capacity for the day: max capacity, lowered by the charity's morning availability answer. None = unavailable."""
    av = db.query(CharityAvailability).filter_by(charity_id=ch.charity_id, date=d).first()
    if av and av.status == "unavailable":
        return None
    cap = ch.max_capacity_meals
    if av and av.available_capacity is not None:
        cap = min(cap, av.available_capacity)
    return cap


def _score(dist_km, cap_left, qty, priority, slack_min):
    w = config.MATCH_WEIGHTS
    s = (w["distance"] * max(0.0, 1 - dist_km / config.MAX_KM) + w["capacity"] * min(1.0, cap_left / max(qty, 1))
         + w["priority"] * priority + w["time_slack"] * (1.0 if slack_min is None else min(1.0, slack_min / 180)))
    return round(s, 3)


def rank_charities(db, s: ActualSurplus, committed: dict):
    food = db.get(FoodItem, s.food_id)
    need = s.actual_surplus - placed_qty(db, s.id)
    already = {x.charity_id for x in db.query(DonationRequest).filter_by(actual_surplus_id=s.id)}
    ranked = []
    for ch in db.query(Charity).all():
        if ch.charity_id in already:
            continue
        cats = {r.food_category for r in db.query(CharityRequirement).filter_by(charity_id=ch.charity_id)}
        if food.food_category not in cats:
            continue
        dist = db.get(Distance, (s.restaurant_id, ch.charity_id))
        limit = _cap_limit(db, ch, s.date)
        if dist is None or limit is None:
            continue
        cap_left = limit - committed.get(ch.charity_id, 0)
        if cap_left <= 0:
            continue
        ps = datetime.combine(s.date, hm(ch.pickup_start))
        pe = datetime.combine(s.date, hm(ch.pickup_end))
        arrival = ps + timedelta(minutes=dist.estimated_travel_minutes)
        latest = min(pe, s.safe_distribution_deadline)
        if arrival > latest:
            continue
        slack = (latest - arrival).total_seconds() / 60
        sc = _score(dist.distance_km, cap_left, need, ch.priority_score, slack)
        ranked.append({"charity": ch, "score": sc, "cap_left": cap_left,
                       "explanation": (f"{ch.name} accepts {food.food_category}; {dist.distance_km} km (~{dist.estimated_travel_minutes} min); "
                                       f"capacity left {cap_left} meals; pickup {ch.pickup_start}-{ch.pickup_end} fits before the safe "
                                       f"deadline {s.safe_distribution_deadline:%H:%M}; priority {ch.priority_score}; score {sc}")})
    ranked.sort(key=lambda r: -r["score"])
    return ranked


def place_surplus(db, s: ActualSurplus, committed: dict):
    """Offer the not-yet-placed quantity to ranked charities. Only eligible surplus can ever be offered."""
    need = s.actual_surplus - placed_qty(db, s.id)
    created = []
    if not s.is_eligible or need <= 0:
        return created, max(need, 0)
    for i, c in enumerate(rank_charities(db, s, committed), 1):
        if need <= 0:
            break
        qty = min(need, c["cap_left"])
        d = DonationRequest(actual_surplus_id=s.id, charity_id=c["charity"].charity_id, restaurant_id=s.restaurant_id,
                            food_id=s.food_id, date=s.date, offered_quantity=qty, status="offered",
                            match_score=c["score"], match_rank=i, match_explanation=c["explanation"])
        db.add(d)
        created.append(d)
        committed[c["charity"].charity_id] = committed.get(c["charity"].charity_id, 0) + qty
        need -= qty
    db.flush()
    return created, need


def suitable_for_expected(db, restaurant_id: str, food_id: str, d: Date, quantity: int):
    """Morning (WF2): category + capacity + distance only (deadline is unknown before the shift)."""
    food = db.get(FoodItem, food_id)
    committed = committed_by_charity(db, d)
    out = []
    for ch in db.query(Charity).all():
        cats = {r.food_category for r in db.query(CharityRequirement).filter_by(charity_id=ch.charity_id)}
        dist = db.get(Distance, (restaurant_id, ch.charity_id))
        limit = _cap_limit(db, ch, d)
        if food.food_category not in cats or dist is None or limit is None:
            continue
        cap_left = limit - committed.get(ch.charity_id, 0)
        if cap_left <= 0:
            continue
        out.append({"charity_id": ch.charity_id, "name": ch.name, "distance_km": dist.distance_km,
                    "capacity_left": cap_left, "pickup_start": ch.pickup_start, "pickup_end": ch.pickup_end,
                    "score": _score(dist.distance_km, cap_left, quantity, ch.priority_score, None)})
    return sorted(out, key=lambda r: -r["score"])
