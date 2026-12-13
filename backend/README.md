# Food Rescue AI - Backend (FastAPI + SQLAlchemy)

## Run
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000        # docs: http://localhost:8000/docs
```
- First start creates `food_rescue.db` (SQLite) and **auto-loads the CSVs** from `../data` (override with `DATA_DIR`).
- Re-seed: `python -m database.seed --reset`
- ML API must run on port 8001 (`uvicorn api:app --port 8001` inside `machine-learning/`). No ML yet? `ML_MOCK=true`.
- PostgreSQL/Supabase: set `DATABASE_URL=postgresql+psycopg2://...` and `pip install psycopg2-binary`.
- Auth: set `API_KEY=xyz` and send header `X-API-Key: xyz` from n8n/frontend (empty = off).
- Tests: `pytest -q`

## Endpoints (by workflow)
| WF | Endpoint | Purpose |
|---|---|---|
| ref | GET /restaurants, /restaurants/{id}, /food-items, /food-rules, /charities, /charities/{id}, /charities/distances | reference data |
| WF1 | GET /sales/planned-production?date= | items to send to ML `/predict` |
| WF1 | POST /predictions | save ML response as-is (validated, upsert) |
| WF1 | POST /predictions/run | backend calls ML + saves (alternative) |
| WF1 | GET /predictions?date=, /predictions/surplus-summary?date= | expected surplus, at-risk items |
| WF2 | GET /charities/suitable?restaurant_id&food_id&date&quantity | charities for expected surplus |
| WF2 | POST /charities/{id}/availability | save charity morning answer |
| WF3 | POST /sales/actual | restaurant submits actuals -> actual surplus + safety eligibility + prediction comparison/flag |
| WF3 | GET /sales/actual?date=&eligible_only= | actual surplus |
| WF4 | POST /matching/run {date} | rank charities + create offers + explanations (safe to re-run) |
| WF5 | GET /donations, /donations/{id} | offers, responses, pickup |
| WF5 | POST /donations/{id}/respond {accept/reject/partial} | charity answer |
| WF5 | POST /donations/{id}/reoffer | send remaining quantity to next charity |
| WF5 | POST /donations/{id}/pickup | record collection |
| WF5 | POST /donations | manual offer (idempotency_key) |
| WF6 | GET /reports/summary, /reports/daily, /reports/prediction-accuracy | impact + MAE |
| WF6 | POST/GET /logs | workflow execution logs |
| AI | GET /assistant/context?date= | real records for the AI assistant |

## Rules kept in the backend (config.py + services/)
- Eligibility = `food_eligibility_rules.csv` only: deadline = prep time (Morning 11:00 / Afternoon 15:00 / Evening 19:00) + max safe hours. Ineligible food can never be offered (422).
- Matching: hard filters (category, capacity, morning availability, pickup window vs safe deadline incl. travel time) then score = 0.35 distance + 0.25 capacity + 0.25 priority + 0.15 time slack.
- Idempotency: unique (surplus, charity) offers, unique pickup per donation, upserts for predictions/actuals, repeated respond/pickup calls are no-ops.
- Anything left unplaced is returned as `unmatched` / `needs_human_review` (no silent confirmation).
