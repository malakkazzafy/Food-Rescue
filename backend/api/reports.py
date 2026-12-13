from datetime import date as Date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from api.deps import require_key
from database.db import get_db
from models.tables import ActualSurplus, DonationRequest, WorkflowLog

router = APIRouter(prefix="/reports", tags=["reports"], dependencies=[Depends(require_key)])


def summarize(db, d1: Date, d2: Date) -> dict:
    sur = db.query(ActualSurplus).filter(ActualSurplus.date >= d1, ActualSurplus.date <= d2).all()
    dons = db.query(DonationRequest).filter(DonationRequest.date >= d1, DonationRequest.date <= d2).all()
    total = sum(s.actual_surplus for s in sur)
    eligible = sum(s.actual_surplus for s in sur if s.is_eligible)
    picked = sum(d.picked_up_quantity or 0 for d in dons)
    elig_rows = [s for s in sur if s.is_eligible and s.actual_surplus > 0]
    matched = {d.actual_surplus_id for d in dons if d.status != "rejected"}
    status = {}
    for d in dons:
        status[d.status] = status.get(d.status, 0) + 1
    logs = db.query(WorkflowLog).filter(WorkflowLog.created_at >= d1, WorkflowLog.created_at < d2 + timedelta(days=1)).all()
    return {"date_from": d1, "date_to": d2, "total_actual_surplus": total, "eligible_surplus": eligible,
            "ineligible_surplus": total - eligible, "meals_offered": sum(d.offered_quantity for d in dons),
            "meals_accepted": sum(d.accepted_quantity or 0 for d in dons), "meals_donated": picked,
            "meals_wasted": total - picked, "donation_rate": round(picked / eligible, 3) if eligible else None,
            "matching_success_rate": round(len([s for s in elig_rows if s.id in matched]) / len(elig_rows), 3) if elig_rows else None,
            "donations_by_status": status,
            "workflow_runs": {"success": sum(l.status == "success" for l in logs), "failed": sum(l.status == "failed" for l in logs)}}


@router.get("/summary")
def summary(date_from: Date, date_to: Date, db: Session = Depends(get_db)):
    return summarize(db, date_from, date_to)


@router.get("/daily")
def daily(date_from: Date, date_to: Date, db: Session = Depends(get_db)):
    days = (date_to - date_from).days + 1
    return [summarize(db, date_from + timedelta(days=i), date_from + timedelta(days=i)) for i in range(min(days, 92))]


@router.get("/prediction-accuracy")
def accuracy(date_from: Date, date_to: Date, db: Session = Depends(get_db)):
    rows = db.query(ActualSurplus).filter(ActualSurplus.date >= date_from, ActualSurplus.date <= date_to,
                                          ActualSurplus.predicted_surplus.isnot(None)).all()
    errs = [abs(r.prediction_error) for r in rows]
    return {"compared_items": len(rows), "mae_surplus": round(sum(errs) / len(errs), 3) if errs else None,
            "flagged_items": sum(bool(r.flagged) for r in rows),
            "predicted_total": sum(r.predicted_surplus for r in rows), "actual_total": sum(r.actual_surplus for r in rows)}
