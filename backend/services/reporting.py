from datetime import datetime, time, timedelta
from models.tables import ActualSurplus, DonationRequest, WorkflowLog


def summarize(db, d1, d2):
    sur = db.query(ActualSurplus).filter(ActualSurplus.date >= d1, ActualSurplus.date <= d2).all()
    dons = db.query(DonationRequest).filter(DonationRequest.date >= d1, DonationRequest.date <= d2).all()
    total = sum(s.actual_surplus for s in sur)
    eligible = sum(s.actual_surplus for s in sur if s.is_eligible)
    picked = sum(d.picked_up_quantity or 0 for d in dons)
    elig_rows = {s.id for s in sur if s.is_eligible and s.actual_surplus > 0}
    matched = {d.actual_surplus_id for d in dons if d.status != "rejected"} & elig_rows
    status = {}
    for d in dons:
        status[d.status] = status.get(d.status, 0) + 1
    resolved = [d for d in dons if d.status in ("accepted", "partially_accepted", "rejected", "picked_up")]
    logs = db.query(WorkflowLog).filter(WorkflowLog.created_at >= datetime.combine(d1, time.min),
                                        WorkflowLog.created_at < datetime.combine(d2 + timedelta(days=1), time.min)).all()
    return {
        "date_from": d1, "date_to": d2,
        "total_actual_surplus": total, "eligible_surplus": eligible, "ineligible_surplus": total - eligible,
        "meals_offered": sum(d.offered_quantity for d in dons), "meals_accepted": sum(d.accepted_quantity or 0 for d in dons),
        "meals_donated": picked, "meals_wasted": total - picked,
        "donation_rate": round(picked / eligible, 3) if eligible else None,
        "matching_success_rate": round(len(matched) / len(elig_rows), 3) if elig_rows else None,
        "acceptance_rate": round(sum(1 for d in resolved if d.status != "rejected") / len(resolved), 3) if resolved else None,
        "donations_by_status": status,
        "workflow_runs": {"success": sum(1 for l in logs if l.status == "success"),
                          "failed": sum(1 for l in logs if l.status == "failed"),
                          "warning": sum(1 for l in logs if l.status == "warning")},
    }


def accuracy(db, d1, d2):
    rows = db.query(ActualSurplus).filter(ActualSurplus.date >= d1, ActualSurplus.date <= d2,
                                          ActualSurplus.predicted_surplus.isnot(None)).all()
    if not rows:
        return {"compared_items": 0, "surplus_mae": None, "flagged_items": 0, "bias": None}
    errs = [r.prediction_error for r in rows]
    return {"compared_items": len(rows), "surplus_mae": round(sum(abs(e) for e in errs) / len(errs), 3),
            "bias": round(sum(errs) / len(errs), 3),   # >0 = actual surplus higher than predicted
            "flagged_items": sum(1 for r in rows if r.flagged)}
