# Data Dictionary & Assumptions (Phase 1, v2)

## Files
| File | Rows | Purpose |
|---|---|---|
| data/restaurants/restaurants.csv | 6 | Restaurants; `daily_production_target` = avg weekday production (matches sales data) |
| data/restaurants/food_items.csv | 12 | Menu items with `default_storage` |
| data/charities/charities.csv | 4 | Capacity, accepted categories (`;`-separated), pickup window, priority |
| data/charities/restaurant_charity_distances.csv | 24 | km + travel minutes |
| data/food_rules/food_eligibility_rules.csv | 3 | Verified safety rules (source of truth) |
| data/historical_sales/historical_sales.csv | 4320 | 120 days x 12 items x 3 shifts (2026-08-05 to 2026-12-02) |

## historical_sales columns
restaurant_id, food_id, date, shift, food_item, food_category, quantity_produced, quantity_sold, day_of_week, is_weekend, selling_price, remaining_quantity, storage_conditions, is_eligible_for_donation, **prep_time (new)**, safe_distribution_deadline

## Assumptions
- Weekend = Friday + Saturday (Egypt). Thursday has a mild demand bump (x1.10) but is_weekend = 0.
- Shift share of daily production: Morning 25% / Afternoon 30% / Evening 45%.
- Demand = restaurant target x item share x shift share x day-of-week factor / item buffer, with ~8% noise. ML target: `quantity_sold`; surplus = produced - predicted sold.
- Storage: each item has a default storage; ~8% of rows are a "storage lapse" = Room Temp (ineligible).
- prep_time: Morning 11:00, Afternoon 15:00, Evening 19:00.
- **safe_distribution_deadline = prep_time + max_safe_hours_after_prep** (from food_eligibility_rules.csv). Never AI-generated.
- is_eligible_for_donation = rule default eligible AND remaining > 0 AND deadline >= 16:30 (earliest charity pickup).
- Charity pickup windows widened (16:30-23:30) so deadlines can overlap pickups. WF4 must still check: pickup window vs deadline, travel time, capacity, accepted category.
