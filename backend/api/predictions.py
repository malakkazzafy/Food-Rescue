from datetime import date as Date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import config
from api.deps import require_key, row
from database.db import get_db
from models.schemas import PredictionsSaveIn, RunPredictionsIn
from models.tables import FoodItem, Prediction, Restaurant
from services import ml_client
from services.planning import planned_items

router = APIRouter(prefix="/predictions", tags=["predictions"], dependencies=[Depends(require_key)])


def _upsert(db, preds: list[dict]):
    out = []
    for p in preds:
        d = Date.fromisoformat(str(p["prediction_date"]))
        if not db.get(Restaurant, p["restaurant_id"]) or not db.get(FoodItem, p["food_id"]):
            raise HTTPException(422, f"unknown restaurant/food: {p['restaurant_id']}/{p['food_id']}")
        x = db.query(Prediction).filter_by(restaurant_id=p["restaurant_id"], food_id=p["food_id"], date=d, shift=p["shift"]).first()
        vals = dict(quantity_produced=p["quantity_produced"], predicted_sales=p["predicted_sales"],
                    expected_surplus=p["expected_surplus"], model_name=p.get("model_name"), model_mae=p.get("model_mae"))
        if x:
            for k, v in vals.items():
                setattr(x, k, v)
        else:
            x = Prediction(restaurant_id=p["restaurant_id"], food_id=p["food_id"], date=d, shift=p["shift"], **vals)
            db.add(x)
        out.append(x)
    db.commit()
    return [row(x) for x in out]


@router.post("")
def save_predictions(body: PredictionsSaveIn, db: Session = Depends(get_db)):
    """WF1: save ML output exactly as returned by the ML API (validated, idempotent upsert)."""
    saved = _upsert(db, [p.model_dump(mode="json") for p in body.predictions])
    return {"saved": len(saved), "predictions": saved}


@router.post("/run")
def run(body: RunPredictionsIn, db: Session = Depends(get_db)):
    """Backend calls the ML API itself (alternative to n8n calling ML directly)."""
    items = [i.model_dump(mode="json") for i in body.items] if body.items else planned_items(db, body.date, body.restaurant_id)
    if not items:
        raise HTTPException(404, "nothing to predict")
    try:
        preds = ml_client.predict(items)
    except ml_client.MLUnavailable as e:
        raise HTTPException(502, str(e))
    saved = _upsert(db, preds)
    return {"saved": len(saved), "total_expected_surplus": sum(p["expected_surplus"] for p in saved), "predictions": saved}


@router.get("")
def list_predictions(date: Date, restaurant_id: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Prediction).filter_by(date=date)
    if restaurant_id:
        q = q.filter_by(restaurant_id=restaurant_id)
    return [row(p) for p in q.order_by(Prediction.restaurant_id, Prediction.food_id)]


@router.get("/surplus-summary")
def surplus_summary(date: Date, db: Session = Depends(get_db)):
    """Restaurants ranked by expected surplus; items >= AT_RISK_MIN are flagged at_risk."""
    names = {f.food_id: f.food_item for f in db.query(FoodItem)}
    rests = {r.restaurant_id: r.name for r in db.query(Restaurant)}
    agg: dict = {}
    for p in db.query(Prediction).filter_by(date=date):
        a = agg.setdefault(p.restaurant_id, {"restaurant_id": p.restaurant_id, "name": rests[p.restaurant_id],
                                             "total_expected_surplus": 0, "items": []})
        a["total_expected_surplus"] += p.expected_surplus
        a["items"].append({"food_id": p.food_id, "food_item": names[p.food_id], "shift": p.shift,
                           "expected_surplus": p.expected_surplus, "at_risk": p.expected_surplus >= config.AT_RISK_MIN})
    return sorted(agg.values(), key=lambda a: -a["total_expected_surplus"])
