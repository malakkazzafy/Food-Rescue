import httpx
import config


class MLUnavailable(Exception):
    pass


def predict(items: list[dict]) -> list[dict]:
    """Calls the ML API (POST /predict). ML_MOCK=true returns a fake 85%-sold prediction for demos/tests."""
    if config.ML_MOCK:
        return [{**i, "food_item": i["food_id"], "predicted_sales": int(round(i["quantity_produced"] * 0.85)),
                 "expected_surplus": i["quantity_produced"] - int(round(i["quantity_produced"] * 0.85)),
                 "prediction_date": i["date"], "model_name": "mock", "model_mae": 0.0} for i in items]
    try:
        r = httpx.post(f"{config.ML_API_URL}/predict", json={"items": items}, timeout=30)
    except httpx.HTTPError as e:
        raise MLUnavailable(f"ML API unreachable: {e}")
    if r.status_code != 200:
        raise MLUnavailable(f"ML API error {r.status_code}: {r.text[:300]}")
    return r.json()["predictions"]
