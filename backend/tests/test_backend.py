"""Run from backend/:  pytest -q      (uses a temp DB + mock ML; needs ../data or DATA_DIR)"""
import os, tempfile
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["ML_MOCK"] = "true"
from fastapi.testclient import TestClient
from main import app

D = "2026-12-04"  # Friday


def test_full_flow():
    with TestClient(app) as c:
        assert len(c.get("/restaurants").json()) == 6
        assert len(c.get("/charities").json()) == 4
        # WF1
        plan = c.get(f"/sales/planned-production?date={D}").json()["items"]
        assert len(plan) == 36
        r = c.post("/predictions/run", json={"date": D}).json()
        assert r["saved"] == 36
        assert c.post("/predictions/run", json={"date": D}).json()["saved"] == 36   # idempotent upsert
        assert len(c.get(f"/predictions?date={D}").json()) == 36
        assert c.get(f"/predictions/surplus-summary?date={D}").json()[0]["total_expected_surplus"] > 0
        bad = {"predictions": [{"restaurant_id": "REST_01", "food_id": "FOOD_01", "shift": "Evening", "quantity_produced": 10,
                                "predicted_sales": 5, "expected_surplus": 9, "prediction_date": D}]}
        assert c.post("/predictions", json=bad).status_code == 422
        # WF2
        assert c.get(f"/charities/suitable?restaurant_id=REST_01&food_id=FOOD_01&date={D}&quantity=20").json()
        assert c.post("/charities/CHAR_04/availability", json={"date": D, "status": "unavailable"}).status_code == 200
        # WF3
        sub = {"restaurant_id": "REST_01", "date": D, "shift": "Evening", "items": [
            {"food_id": "FOOD_01", "quantity_produced": 90, "quantity_sold": 70},
            {"food_id": "FOOD_02", "quantity_produced": 70, "quantity_sold": 60, "storage_conditions": "Room Temp (22°C)"}]}
        a = c.post("/sales/actual", json=sub).json()
        assert a["items"][0]["is_eligible"] and not a["items"][1]["is_eligible"]
        assert c.post("/sales/actual", json=sub).json()["count"] == 2                # duplicate submit ok
        assert len(c.get(f"/sales/actual?date={D}").json()) == 2
        morning = {"restaurant_id": "REST_01", "date": D, "shift": "Morning", "items": [{"food_id": "FOOD_01", "quantity_produced": 50, "quantity_sold": 30}]}
        morning_result = c.post("/sales/actual", json=morning).json()
        assert morning_result["items"][0]["is_eligible"] is True
        morning_surplus_id = morning_result["items"][0]["id"]
        assert c.post("/sales/actual", json={**sub, "restaurant_id": "REST_02"}).status_code == 422
        # WF4
        m = c.post("/matching/run", json={"date": D}).json()
        assert m["offers_created"] >= 1 and m["offers"][0]["match_explanation"]
        assert c.post("/matching/run", json={"date": D}).json()["offers_created"] == 0   # no duplicates
        sid = [x for x in c.get(f"/sales/actual?date={D}").json() if x["food_id"] == "FOOD_01" and x["shift"] == "Evening"][0]["id"]
        # cannot offer unsafe food
        unsafe = [x for x in c.get(f"/sales/actual?date={D}").json() if not x["is_eligible"]][0]["id"]
        assert c.post("/donations", json={"actual_surplus_id": unsafe, "charity_id": "CHAR_01", "offered_quantity": 1}).status_code == 422
        # WF5
        d = [x for x in c.get(f"/donations?date={D}").json() if x["actual_surplus_id"] == sid][0]
        r = c.post(f"/donations/{d['id']}/respond", json={"response": "partial", "accepted_quantity": 8}).json()
        assert r["status"] == "partially_accepted" and r["remaining_to_reoffer"] == 12
        assert c.post(f"/donations/{d['id']}/respond", json={"response": "partial", "accepted_quantity": 8}).json()["idempotent"]
        assert c.post(f"/donations/{d['id']}/respond", json={"response": "reject"}).status_code == 409
        ro = c.post(f"/donations/{d['id']}/reoffer").json()
        assert ro["new_offers"] and ro["new_offers"][0]["charity_id"] != d["charity_id"]
        p = c.post(f"/donations/{d['id']}/pickup", json={"picked_up_by": "driver1"}).json()
        assert p["status"] == "picked_up" and p["picked_up_quantity"] == 8
        assert c.post(f"/donations/{d['id']}/pickup", json={}).json()["idempotent"]
        # WF6
        s = c.get(f"/reports/summary?date_from={D}&date_to={D}").json()
        assert s["meals_donated"] == 8 and s["ineligible_surplus"] >= 10
        assert c.get(f"/reports/prediction-accuracy?date_from={D}&date_to={D}").json()["compared_items"] >= 1
        c.post("/logs", json={"workflow": "WF4", "status": "failed", "message": "x"})
        assert c.get("/logs?status=failed").json()
        ctx = c.get(f"/assistant/context?date={D}").json()
        assert ctx["donations"] and ctx["last_7_days"]["meals_donated"] == 8
       # Morning food should be matched because charities can arrive before its deadline.
        # Morning food should be successfully matched.
        assert any(
           o["actual_surplus_id"] == morning_surplus_id
           for o in m["offers"])