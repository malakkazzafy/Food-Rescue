"""Step 8: prediction function used by the backend / n8n.
Input : list of dicts (today's planned production per item+shift)
Output: predicted sales + expected surplus per item (Expected Surplus = Production - Predicted Sales)
"""
import json
from datetime import date
import joblib
import pandas as pd
from baseline_model import GroupAverageBaseline  # noqa: F401 (needed to load the saved baseline)
from data_preparation import ROOT, FEATURES

MODEL_DIR = ROOT / "machine-learning" / "models"
_model = joblib.load(MODEL_DIR / "best_model.joblib")
_info = json.load(open(MODEL_DIR / "model_info.json"))
_ITEM_IDS = None
_items = pd.read_csv(ROOT / "data" / "restaurants" / "food_items.csv").set_index("food_id")

REQUIRED = ["restaurant_id", "food_id", "shift", "date", "quantity_produced"]


def predict_surplus(records: list[dict]) -> list[dict]:
    df = pd.DataFrame(records)
    missing = [c for c in REQUIRED if c not in df.columns]
    if missing:
        raise ValueError(f"missing fields: {missing}")           # validation (Step 13)
    d = pd.to_datetime(df["date"])
    df["day_of_week"] = d.dt.day_name()
    df["is_weekend"] = d.dt.day_name().isin(["Friday", "Saturday"]).astype(int)
    if "selling_price" not in df.columns:
        df["selling_price"] = df["food_id"].map(_items["selling_price"])

    sales = pd.Series(_model.predict(df[FEATURES])).clip(lower=0)
    sales = sales.clip(upper=df["quantity_produced"].values).round().astype(int)

    return [{
        "restaurant_id": r.restaurant_id, "food_id": r.food_id,
        "food_item": _items.loc[r.food_id, "food_item"], "shift": r.shift,
        "quantity_produced": int(r.quantity_produced),
        "predicted_sales": int(s), "expected_surplus": int(r.quantity_produced - s),
        "prediction_date": str(pd.to_datetime(r.date).date()),
        "model_name": _info["model_name"], "model_mae": _info["mae_sales_test"],
    } for r, s in zip(df.itertuples(), sales)]


if __name__ == "__main__":
    demo = [{"restaurant_id": "REST_01", "food_id": "FOOD_01", "shift": "Evening",
             "date": str(date.today()), "quantity_produced": 90},
            {"restaurant_id": "REST_05", "food_id": "FOOD_10", "shift": "Morning",
             "date": str(date.today()), "quantity_produced": 40}]
    print(json.dumps(predict_surplus(demo), indent=2))
