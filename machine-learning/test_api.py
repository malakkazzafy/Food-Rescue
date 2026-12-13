"""Quick API tests: python test_api.py"""
from fastapi.testclient import TestClient
from api import app

c = TestClient(app)
ok = {"items": [{"restaurant_id": "REST_01", "food_id": "FOOD_01", "shift": "Evening", "date": "2026-12-04", "quantity_produced": 90},
                {"restaurant_id": "REST_05", "food_id": "FOOD_10", "shift": "Morning", "date": "2026-12-04", "quantity_produced": 40}]}

def test_all():
    assert c.get("/health").json()["status"] == "ok"
    r = c.post("/predict", json=ok); assert r.status_code == 200, r.text
    d = r.json(); assert d["count"] == 2
    for p in d["predictions"]:
        assert 0 <= p["predicted_sales"] <= p["quantity_produced"]
        assert p["expected_surplus"] == p["quantity_produced"] - p["predicted_sales"]
    bad_id = {"items": [{**ok["items"][0], "restaurant_id": "REST_99"}]}
    assert c.post("/predict", json=bad_id).status_code == 422          # unknown restaurant
    bad_shift = {"items": [{**ok["items"][0], "shift": "Night"}]}
    assert c.post("/predict", json=bad_shift).status_code == 422       # invalid shift
    assert c.post("/predict", json={"items": []}).status_code == 422   # empty list
    assert c.post("/predict", json={"items": [{**ok["items"][0], "quantity_produced": -5}]}).status_code == 422
    print("ALL TESTS PASSED"); print(r.text)

if __name__ == "__main__":
    test_all()
