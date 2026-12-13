from datetime import date as Date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from api.deps import require_key, row
from database.db import get_db
from models.schemas import DonationCreateIn, MatchRunIn, PickupIn, RespondIn
from models.tables import (ActualSurplus, Charity, CharityResponse, DonationRequest, PickupRecord)
from services.matching import committed_by_charity, place_surplus, placed_qty

router = APIRouter(tags=["donations"], dependencies=[Depends(require_key)])


def _view(db, d: DonationRequest, full=False):
    ch = db.get(Charity, d.charity_id)
    out = {**row(d), "charity_name": ch.name if ch else None}
    if full:
        out["responses"] = [row(r) for r in db.query(CharityResponse).filter_by(donation_id=d.id).order_by(CharityResponse.id)]
        p = db.query(PickupRecord).filter_by(donation_id=d.id).first()
        out["pickup"] = row(p) if p else None
        s = db.get(ActualSurplus, d.actual_surplus_id)
        out["safe_distribution_deadline"] = s.safe_distribution_deadline if s else None
    return out


def _get(db, donation_id):
    d = db.get(DonationRequest, donation_id)
    if not d:
        raise HTTPException(404, "donation not found")
    return d


@router.post("/matching/run")
def run_matching(body: MatchRunIn, db: Session = Depends(get_db)):
    """WF4: rank charities for every eligible actual surplus of the day and create offers. Safe to re-run."""
    q = db.query(ActualSurplus).filter(ActualSurplus.date == body.date, ActualSurplus.is_eligible.is_(True),
                                       ActualSurplus.actual_surplus > 0)
    if body.restaurant_id:
        q = q.filter(ActualSurplus.restaurant_id == body.restaurant_id)
    rows = q.order_by(ActualSurplus.safe_distribution_deadline, ActualSurplus.actual_surplus.desc()).all()
    committed = committed_by_charity(db, body.date)
    created, unmatched = [], []
    for s in rows:
        new, left = place_surplus(db, s, committed)
        created += new
        if left > 0:
            unmatched.append({"actual_surplus_id": s.id, "restaurant_id": s.restaurant_id, "food_id": s.food_id,
                              "shift": s.shift, "unplaced_quantity": left,
                              "reason": "no suitable charity (category, capacity, pickup window or deadline)"})
    db.commit()
    return {"date": body.date, "surplus_rows": len(rows), "offers_created": len(created),
            "offered_meals": sum(d.offered_quantity for d in created),
            "offers": [_view(db, d) for d in created], "unmatched": unmatched}


@router.get("/donations")
def list_donations(date: Date | None = None, status: str | None = None, charity_id: str | None = None,
                   restaurant_id: str | None = None, db: Session = Depends(get_db)):
    q = db.query(DonationRequest)
    if date:
        q = q.filter_by(date=date)
    if status:
        q = q.filter_by(status=status)
    if charity_id:
        q = q.filter_by(charity_id=charity_id)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    return [_view(db, d) for d in q.order_by(DonationRequest.created_at.desc())]


@router.get("/donations/{donation_id}")
def get_donation(donation_id: str, db: Session = Depends(get_db)):
    return _view(db, _get(db, donation_id), full=True)


@router.post("/donations")
def create_donation(body: DonationCreateIn, db: Session = Depends(get_db)):
    """Manual offer. Idempotent via idempotency_key and via (surplus, charity) uniqueness."""
    if body.idempotency_key:
        ex = db.query(DonationRequest).filter_by(idempotency_key=body.idempotency_key).first()
        if ex:
            return {**_view(db, ex), "idempotent": True}
    s = db.get(ActualSurplus, body.actual_surplus_id)
    ch = db.get(Charity, body.charity_id)
    if not s or not ch:
        raise HTTPException(404, "surplus or charity not found")
    ex = db.query(DonationRequest).filter_by(actual_surplus_id=s.id, charity_id=ch.charity_id).first()
    if ex:
        return {**_view(db, ex), "idempotent": True}
    if not s.is_eligible:   # food-safety guardrail
        raise HTTPException(422, f"surplus not eligible for donation: {s.ineligible_reason}")
    if body.offered_quantity > s.actual_surplus - placed_qty(db, s.id):
        raise HTTPException(422, "offered_quantity exceeds the unplaced surplus")
    d = DonationRequest(actual_surplus_id=s.id, charity_id=ch.charity_id, restaurant_id=s.restaurant_id, food_id=s.food_id,
                        date=s.date, offered_quantity=body.offered_quantity, status="offered",
                        match_explanation="manual offer", idempotency_key=body.idempotency_key)
    db.add(d)
    db.commit()
    return _view(db, d)


@router.post("/donations/{donation_id}/respond")
def respond(donation_id: str, body: RespondIn, db: Session = Depends(get_db)):
    """Charity accepts / rejects / partially accepts. Repeating the same answer is a no-op."""
    d = _get(db, donation_id)
    if body.response == "accept":
        qty, status = d.offered_quantity, "accepted"
    elif body.response == "reject":
        qty, status = 0, "rejected"
    else:
        if body.accepted_quantity is None or not 0 < body.accepted_quantity < d.offered_quantity:
            raise HTTPException(422, "partial needs 0 < accepted_quantity < offered_quantity")
        qty, status = body.accepted_quantity, "partially_accepted"
    if d.status != "offered":
        if d.status == status and d.accepted_quantity == qty:
            return {**_view(db, d), "idempotent": True}
        raise HTTPException(409, f"donation already '{d.status}'")
    d.status, d.accepted_quantity = status, qty
    db.add(CharityResponse(donation_id=d.id, response=body.response, accepted_quantity=qty, note=body.note))
    db.flush()
    s = db.get(ActualSurplus, d.actual_surplus_id)
    remaining = s.actual_surplus - placed_qty(db, s.id)
    db.commit()
    return {**_view(db, d), "remaining_to_reoffer": remaining}


@router.post("/donations/{donation_id}/reoffer")
def reoffer(donation_id: str, db: Session = Depends(get_db)):
    """Offer what is still unplaced for this donation's surplus to the next best charity."""
    d = _get(db, donation_id)
    s = db.get(ActualSurplus, d.actual_surplus_id)
    new, left = place_surplus(db, s, committed_by_charity(db, s.date))
    db.commit()
    return {"actual_surplus_id": s.id, "new_offers": [_view(db, x) for x in new], "still_unplaced": left,
            "needs_human_review": left > 0}


@router.post("/donations/{donation_id}/pickup")
def pickup(donation_id: str, body: PickupIn, db: Session = Depends(get_db)):
    """Record collection. Duplicate calls return the same record."""
    d = _get(db, donation_id)
    ex = db.query(PickupRecord).filter_by(donation_id=d.id).first()
    if ex:
        return {**_view(db, d), "pickup": row(ex), "idempotent": True}
    if d.status not in ("accepted", "partially_accepted"):
        raise HTTPException(409, f"cannot record pickup for a '{d.status}' donation")
    qty = body.picked_up_quantity or d.accepted_quantity
    if qty > d.accepted_quantity:
        raise HTTPException(422, "picked_up_quantity exceeds accepted_quantity")
    s = db.get(ActualSurplus, d.actual_surplus_id)
    if body.picked_up_at and s.safe_distribution_deadline and body.picked_up_at > s.safe_distribution_deadline:
        raise HTTPException(422, "pickup is after the safe distribution deadline")
    p = PickupRecord(donation_id=d.id, picked_up_quantity=qty, picked_up_by=body.picked_up_by,
                     **({"picked_up_at": body.picked_up_at} if body.picked_up_at else {}))
    d.status, d.picked_up_quantity = "picked_up", qty
    db.add(p)
    db.commit()
    return {**_view(db, d), "pickup": row(p)}
