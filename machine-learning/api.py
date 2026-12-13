"""Step 8: ML Prediction API (FastAPI).
Run:   uvicorn api:app --reload --port 8001      (from inside machine-learning/)
Docs:  http://localhost:8001/docs
n8n:   HTTP Request node -> POST http://localhost:8001/predict  (JSON body, see PredictRequest)
"""
import json
from datetime import date as Date
from typing import List, Literal, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

import predict as ml  # loads the saved model once at startup

app = FastAPI(title="Food Rescue AI - ML Prediction API", version="1.0")

VALID_RESTAURANTS = {f"REST_{i:02d}" for i in range(1, 7)}
VALID_FOODS = set(ml._items.index)


class PredictItem(BaseModel):
    restaurant_id: str = Field(examples=["REST_01"])
    food_id: str = Field(examples=["FOOD_01"])
    shift: Literal["Morning", "Afternoon", "Evening"]
    date: Date = Field(examples=["2026-12-04"])
    quantity_produced: int = Field(gt=0, le=5000, examples=[90])
    selling_price: Optional[int] = Field(default=None, gt=0)  # optional: looked up from food_items.csv


class PredictRequest(BaseModel):
    items: List[PredictItem] = Field(min_length=1, max_length=200)


class PredictionOut(BaseModel):
    restaurant_id: str
    food_id: str
    food_item: str
    shift: str
    quantity_produced: int
    predicted_sales: int
    expected_surplus: int
    prediction_date: str
    model_name: str
    model_mae: float


class PredictResponse(BaseModel):
    count: int
    total_expected_surplus: int
    predictions: List[PredictionOut]


@app.get("/health")
def health():
    return {"status": "ok", "model": ml._info["model_name"]}


@app.get("/model-info")
def model_info():
    return ml._info


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    # business validation (unknown IDs are rejected, never guessed)
    bad = [i.restaurant_id for i in req.items if i.restaurant_id not in VALID_RESTAURANTS] + \
          [i.food_id for i in req.items if i.food_id not in VALID_FOODS]
    if bad:
        raise HTTPException(status_code=422, detail=f"Unknown restaurant_id/food_id: {sorted(set(bad))}")
    records = [{**i.model_dump(exclude_none=True), "date": str(i.date)} for i in req.items]
    try:
        preds = ml.predict_surplus(records)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"count": len(preds), "total_expected_surplus": sum(p["expected_surplus"] for p in preds),
            "predictions": preds}
