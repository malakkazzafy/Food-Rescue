"""Food Rescue AI - Phase 1 synthetic data generator (v2, all 7 fixes)."""
import os
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

np.random.seed(42)
for d in ["restaurants", "charities", "historical_sales", "food_rules"]:
    os.makedirs(f"data/{d}", exist_ok=True)

# ---------------- Restaurants ----------------
# daily_production_target = average WEEKDAY production (meals) -> now matches the sales data
restaurants = pd.DataFrame([
    ("REST_01", "Nile Bites", "Nasr City", "Egyptian", 360),
    ("REST_02", "Cairo Grill", "Maadi", "Grill", 300),
    ("REST_03", "Pasta & Co", "Zamalek", "Italian", 240),
    ("REST_04", "Shawarma House", "Dokki", "Fast Food", 420),
    ("REST_05", "Green Bowl", "New Cairo", "Healthy", 210),
    ("REST_06", "Al-Sultan Kitchen", "Heliopolis", "Oriental", 330),
], columns=["restaurant_id", "name", "location", "food_category", "daily_production_target"])
restaurants.to_csv("data/restaurants/restaurants.csv", index=False)

# ---------------- Charities (FIX 1: pickup windows now overlap food deadlines) ----------------
charities = pd.DataFrame([
    ("CHAR_01", "Resala Food Bank", "Nasr City", 150, "Egyptian;Oriental;Grill", "17:00", "23:00", 0.92),
    ("CHAR_02", "Maadi Care", "Maadi", 100, "Grill;Healthy;Italian", "17:00", "22:30", 0.88),
    ("CHAR_03", "Orman Relief", "Dokki", 200, "Egyptian;Fast Food;Oriental", "18:00", "23:30", 0.95),
    ("CHAR_04", "New Cairo Hope", "New Cairo", 120, "Healthy;Italian;Grill", "16:30", "22:00", 0.85),
], columns=["charity_id", "name", "location", "max_capacity_meals", "accepted_categories",
            "pickup_start", "pickup_end", "priority_score"])
charities.to_csv("data/charities/charities.csv", index=False)

# ---------------- Distances (unchanged) ----------------
dist = {
    ("Nasr City", "Nasr City"): 3.5, ("Nasr City", "Maadi"): 16.0, ("Nasr City", "Dokki"): 12.5, ("Nasr City", "New Cairo"): 18.0,
    ("Maadi", "Nasr City"): 16.0, ("Maadi", "Maadi"): 2.8, ("Maadi", "Dokki"): 11.0, ("Maadi", "New Cairo"): 22.0,
    ("Zamalek", "Nasr City"): 10.5, ("Zamalek", "Maadi"): 12.0, ("Zamalek", "Dokki"): 3.2, ("Zamalek", "New Cairo"): 25.0,
    ("Dokki", "Nasr City"): 12.5, ("Dokki", "Maadi"): 11.0, ("Dokki", "Dokki"): 2.5, ("Dokki", "New Cairo"): 24.5,
    ("New Cairo", "Nasr City"): 18.0, ("New Cairo", "Maadi"): 22.0, ("New Cairo", "Dokki"): 24.5, ("New Cairo", "New Cairo"): 4.0,
    ("Heliopolis", "Nasr City"): 5.0, ("Heliopolis", "Maadi"): 20.0, ("Heliopolis", "Dokki"): 14.0, ("Heliopolis", "New Cairo"): 19.5,
}
rows = []
for _, r in restaurants.iterrows():
    for _, c in charities.iterrows():
        d = dist[(r["location"], c["location"])]
        rows.append((r["restaurant_id"], c["charity_id"], d, int(round(d * 3.5))))
pd.DataFrame(rows, columns=["restaurant_id", "charity_id", "distance_km", "estimated_travel_minutes"]
             ).to_csv("data/charities/restaurant_charity_distances.csv", index=False)

# ---------------- Eligibility rules ----------------
rules = pd.DataFrame([
    ("Refrigerated (4°C)", 24, True, "Safe if kept refrigerated and distributed before deadline"),
    ("Heated Holding (60°C)", 6, True, "Must be delivered quickly before temperature drops"),
    ("Room Temp (22°C)", 2, False, "High risk at room temperature; usually ineligible for donation"),
], columns=["storage_conditions", "max_safe_hours_after_prep", "is_eligible_default", "notes"])
rules.to_csv("data/food_rules/food_eligibility_rules.csv", index=False)
rule_hours = dict(zip(rules.storage_conditions, rules.max_safe_hours_after_prep))
rule_ok = dict(zip(rules.storage_conditions, rules.is_eligible_default))

# ---------------- Food items (FIX 3: default storage per item) ----------------
REF, HEAT, ROOM = "Refrigerated (4°C)", "Heated Holding (60°C)", "Room Temp (22°C)"
# (restaurant, food_id, name, category, price, item_share, buffer, default_storage)
# item_share = share of restaurant daily production; buffer = production / expected demand
menu = [
    ("REST_01", "FOOD_01", "Koshary", "Egyptian", 60, 0.55, 1.12, HEAT),
    ("REST_01", "FOOD_02", "Molokhia & Rice", "Egyptian", 120, 0.45, 1.20, HEAT),
    ("REST_02", "FOOD_03", "Mixed Grill", "Grill", 220, 0.50, 1.18, HEAT),
    ("REST_02", "FOOD_04", "Grilled Chicken", "Grill", 160, 0.50, 1.10, HEAT),
    ("REST_03", "FOOD_05", "Alfredo Pasta", "Italian", 150, 0.50, 1.22, HEAT),
    ("REST_03", "FOOD_06", "Margherita Pizza", "Italian", 130, 0.50, 1.15, HEAT),
    ("REST_04", "FOOD_07", "Chicken Shawarma", "Fast Food", 85, 0.55, 1.10, HEAT),
    ("REST_04", "FOOD_08", "Beef Shawarma", "Fast Food", 95, 0.45, 1.16, HEAT),
    ("REST_05", "FOOD_09", "Quinoa Salad", "Healthy", 110, 0.55, 1.25, REF),
    ("REST_05", "FOOD_10", "Grilled Salmon Bowl", "Healthy", 210, 0.45, 1.30, REF),
    ("REST_06", "FOOD_11", "Fattah", "Oriental", 170, 0.55, 1.18, HEAT),
    ("REST_06", "FOOD_12", "Stuffed Vine Leaves", "Oriental", 130, 0.45, 1.20, REF),
]
pd.DataFrame([(m[1], m[0], m[2], m[3], m[4], m[7]) for m in menu],
             columns=["food_id", "restaurant_id", "food_item", "food_category", "selling_price", "default_storage"]
             ).to_csv("data/restaurants/food_items.csv", index=False)
target = dict(zip(restaurants.restaurant_id, restaurants.daily_production_target))

# ---------------- Historical sales ----------------
# FIX 4: demand has real patterns (item share, shift, day of week) + small noise
# FIX 7: weekend = Fri/Sat (Egypt); Thursday gets a mild bump
SHIFT_SHARE = {"Morning": 0.25, "Afternoon": 0.30, "Evening": 0.45}
# prep (cooking) time per shift; deadline = prep_time + max_safe_hours (FIX 2)
PREP_TIME = {"Morning": 11, "Afternoon": 15, "Evening": 19}
DOW_FACTOR = {"Sunday": 1.0, "Monday": 0.97, "Tuesday": 0.98, "Wednesday": 1.0,
              "Thursday": 1.10, "Friday": 1.25, "Saturday": 1.22}
EARLIEST_PICKUP = 16.5  # earliest charity pickup_start (16:30)

end = datetime(2026, 12, 2)
num_days = 120
start = end - timedelta(days=num_days - 1)
recs = []
for k in range(num_days):
    day = start + timedelta(days=k)
    dow = day.strftime("%A")
    weekend = int(dow in ["Friday", "Saturday"])
    for rest, fid, name, cat, price, share, buf, default_storage in menu:
        for shift, ss in SHIFT_SHARE.items():
            planned = target[rest] * share * ss * DOW_FACTOR[dow]          # what the restaurant plans to cook
            produced = max(5, int(round(planned * np.random.normal(1, 0.04))))
            # Demand must depend on the production plan available to the forecasting model.
            # The previous version used hidden `planned` demand, independent of the noisy
            # `quantity_produced` feature, which made the ML task unnecessarily unlearnable.
            expected_demand = produced / buf
            demand = expected_demand * np.random.normal(1, 0.08)
            sold = int(min(produced, max(0, round(demand))))
            remaining = produced - sold

            # storage: item default, ~8% chance of a storage lapse -> room temp
            storage = ROOM if np.random.rand() < 0.08 else default_storage

            prep_dt = day.replace(hour=PREP_TIME[shift], minute=0)
            deadline = prep_dt + timedelta(hours=int(rule_hours[storage]))
            deadline_ok = (deadline - day.replace(hour=0, minute=0)).total_seconds() / 3600 >= EARLIEST_PICKUP
            eligible = bool(rule_ok[storage] and remaining > 0 and deadline_ok)

            recs.append({
                "restaurant_id": rest, "food_id": fid, "date": day.strftime("%Y-%m-%d"), "shift": shift,
                "food_item": name, "food_category": cat, "quantity_produced": produced,
                "quantity_sold": sold, "day_of_week": dow, "is_weekend": weekend,
                "selling_price": price, "remaining_quantity": remaining,
                "storage_conditions": storage, "is_eligible_for_donation": eligible,
                "prep_time": prep_dt.strftime("%Y-%m-%d %H:%M"),
                "safe_distribution_deadline": deadline.strftime("%Y-%m-%d %H:%M"),
            })

sales = pd.DataFrame(recs)
sales.to_csv("data/historical_sales/historical_sales.csv", index=False)

# ---------------- Sanity checks ----------------
daily = sales.groupby(["restaurant_id", "date"]).quantity_produced.sum().reset_index()
wk = sales[sales.is_weekend == 0].groupby(["restaurant_id", "date"]).quantity_produced.sum().groupby("restaurant_id").mean().round(0)
print("rows:", len(sales))
print("avg weekday production per restaurant vs target:\n", pd.concat([wk, restaurants.set_index("restaurant_id").daily_production_target], axis=1))
print("surplus rate: %.1f%%" % (100 * sales.remaining_quantity.sum() / sales.quantity_produced.sum()))
print("eligible rows:", sales.is_eligible_for_donation.sum(), "| room-temp rows: %.1f%%" % (100 * (sales.storage_conditions == ROOM).mean()))
print("daily eligible surplus (meals/day): %.0f vs total charity capacity %d" % (
    sales[sales.is_eligible_for_donation].remaining_quantity.sum() / num_days, charities.max_capacity_meals.sum()))
print(sales.groupby("shift").remaining_quantity.mean().round(1))
