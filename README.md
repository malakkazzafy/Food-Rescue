# Food Rescue AI

Predict restaurant food surplus before it happens, then get the safe, eligible part of it to charities in Cairo.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-ML-F7931E?logo=scikitlearn&logoColor=white)
![n8n](https://img.shields.io/badge/n8n-automation-EA4B71?logo=n8n&logoColor=white)

---

## Table of contents

1. [Overview](#overview)
2. [How it works](#how-it-works)
3. [Architecture](#architecture)
4. [Features](#features)
5. [Tech stack](#tech-stack)
6. [Project structure](#project-structure)
7. [Machine learning model](#machine-learning-model)
8. [Safety and matching rules](#safety-and-matching-rules)
9. [n8n workflows](#n8n-workflows)
10. [API overview](#api-overview)
11. [Getting started](#getting-started)
12. [Configuration](#configuration)
13. [Testing](#testing)
14. [Data](#data)
15. [Limitations](#limitations)
16. [Security notes](#security-notes)
17. [Contributors](#contributors)

---

## Overview

Restaurants cook more than they sell. Most of that extra food is still good, and charities nearby could use it, but nobody knows the quantities early enough to organize a pickup before the food goes bad.

Food Rescue AI closes that gap. Each morning a model predicts how many meals each restaurant will not sell. Charities get an early heads-up and say how much they can take. After the shift, the restaurant submits what really happened, and the system matches the leftover food to the best charity, checking food safety deadlines, capacity and travel time along the way. The whole loop runs on n8n automations, a FastAPI backend and a Next.js dashboard with three views: restaurant, charity and admin.

The demo scenario covers 6 restaurants, 12 menu items and 4 charities across Cairo.

## How it works

A normal day in the system:

| Time | What happens | Workflow |
|---|---|---|
| 06:00 | Planned production is pulled from the backend, sent to the ML API, and expected surplus is saved. Items at risk of surplus are flagged. | WF1 |
| 07:00 | Each charity gets a Telegram message and an email asking how much it can take today. A reminder goes out at 10:00 to those who have not answered. | WF2 |
| After each shift | The restaurant submits actual production and sales. The backend computes real surplus, checks food safety, and compares it with the prediction. Large gaps alert the admin. | WF3 |
| After actuals | Matching ranks charities for every eligible surplus item and creates donation offers with an explanation. | WF4 |
| Any time | Charities accept, partly accept or reject an offer, then confirm pickup. Rejected or partial quantities can be re-offered to the next charity. | WF5 |
| 00:05 | A daily impact and accuracy report is emailed. | WF6 |

## Architecture

```mermaid
flowchart LR
    subgraph UI[Next.js dashboard]
        R[Restaurant view]
        C[Charity view]
        A[Admin view]
        M[Mandy assistant]
    end

    subgraph SVC[Services]
        BE[FastAPI backend<br/>port 8000]
        ML[ML prediction API<br/>port 8001]
        DB[(SQLite / PostgreSQL)]
    end

    N8N[n8n workflows<br/>WF1 to WF6]
    MSG[Telegram + Gmail]
    LLM[Gemini]

    R & C & A --> BE
    M --> LLM
    M --> BE
    N8N --> BE
    N8N --> ML
    N8N --> MSG
    BE --> ML
    BE --> DB
    MSG --> N8N
```

Design choices worth knowing:

- The backend is the single source of truth for business rules. n8n orchestrates and notifies, it does not decide.
- Food safety deadlines come from a rules table, never from the model or the assistant.
- The AI assistant only explains. It reads real records from the backend and cannot change eligibility or matching.
- The frontend never calls the backend from the browser. It goes through a Next.js proxy route, so the API key stays on the server.

## Features

**Restaurants**
- Predicted vs actual surplus per item and shift
- Shift form to submit production and sales
- Status of every donation made from their surplus

**Charities**
- Morning availability answer (available or unavailable, with an optional capacity for the day)
- Accept, partly accept or reject each offer
- Pickup confirmation

**Admin**
- Meals saved vs wasted, donation rate and matching success rate
- Model error (MAE) and flagged predictions
- n8n workflow monitor with success and failure counts

**System**
- Per-item demand forecast from a retrained and benchmarked model
- Rule-based food safety eligibility with hard deadlines
- Weighted charity matching with human review for anything unplaced
- Idempotent endpoints, so repeated webhook calls never create duplicates
- Mandy, a chat assistant grounded in the day's real records

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Recharts, SWR |
| Assistant | Vercel AI SDK with Google Gemini |
| Backend | FastAPI, SQLAlchemy 2, Pydantic, httpx |
| Database | SQLite by default, PostgreSQL / Supabase optional |
| ML | pandas, NumPy, scikit-learn, joblib (XGBoost optional) |
| Automation | n8n, Telegram Bot, Gmail |

## Project structure

```
Food-Rescue/
├── backend/                 FastAPI service
│   ├── api/                 Route modules (reference, charities, predictions, sales,
│   │                        donations, reports, logs, assistant)
│   ├── services/            Eligibility, matching, planning, reporting, ML client
│   ├── models/              SQLAlchemy tables and Pydantic schemas
│   ├── database/            Engine setup and CSV seeding
│   ├── demo/                Demo payload generator and WF3 sender
│   ├── tests/               End to end test
│   ├── config.py            Business rules and settings in one place
│   └── verify_live_ml.py    Checks the real ML to backend connection
├── machine-learning/        Training, evaluation and prediction API
│   ├── models/              Saved model and model_info.json
│   └── results/             Model comparison, MAE breakdown, plot
├── FrontEnd/                Next.js app (restaurant, charity, admin, assistant)
├── N8N-WF/                  Exported workflows WF1 to WF6
├── data/                    Synthetic CSVs (restaurants, charities, rules, sales)
├── documentation/           Data dictionary and assumptions
├── generate_data.py         Synthetic data generator
└── restaurants_data.ipynb   Notebook version of the generator
```

## Machine learning model

**Target:** `quantity_sold` per restaurant, item and shift.  
**Surplus:** `quantity_produced - predicted_sales`, with predictions clipped between 0 and the quantity produced.  
**Features:** restaurant, food item, shift, day of week, weekend flag, quantity produced, selling price.  
**Validation:** chronological split, with the last 20 days held out.

Every candidate competes against a simple group-average baseline, and the lowest error wins. The pipeline will deploy the baseline if nothing beats it.

| Rank | Model | MAE (meals) |
|---|---|---|
| 1 | Linear Regression (deployed) | 3.102 |
| 2 | Gradient Boosting | 3.131 |
| 3 | Random Forest | 3.152 |
| 4 | XGBoost | 3.175 |
| 5 | Baseline (group average) | 3.515 |

The deployed model improves on the baseline by about 11.8%.

Error by shift: Morning 2.20, Afternoon 2.78, Evening 4.33. Error by restaurant ranges from 1.97 (Green Bowl) to 4.08 (Shawarma House). Full tables are in `machine-learning/results/`.

These numbers come from a synthetic dataset and a fixed split. They show the pipeline works, not how it would perform on real restaurant data.

Retrain and evaluate from the project root:

```bash
python generate_data.py
cd machine-learning
python train_model.py
python evaluate.py
python test_api.py
```

## Safety and matching rules

All rules live in `backend/config.py` and `backend/services/`.

**Eligibility** uses `data/food_rules/food_eligibility_rules.csv` and nothing else.

| Storage | Safe window after prep | Donatable by default |
|---|---|---|
| Refrigerated (4°C) | 24 hours | Yes |
| Heated holding (60°C) | 6 hours | Yes |
| Room temperature (22°C) | 2 hours | No |

Deadline = shift prep time (Morning 11:00, Afternoon 15:00, Evening 19:00) + safe hours. Ineligible food can never be offered. The API rejects it with a 422.

**Matching** filters charities first, then scores the ones left.

Hard filters: accepted food category, remaining capacity, the charity's morning availability, and a pickup window that still fits before the safe deadline once travel time is counted.

Score: `0.35 distance + 0.25 capacity + 0.25 priority + 0.15 time slack`

Anything that cannot be placed is returned as `unmatched` or `needs_human_review`. Nothing is confirmed silently.

**Flagging:** if actual and predicted surplus differ by 8 meals or more, the item is flagged and the admin is alerted. An item counts as at risk when its expected surplus is 5 meals or more.

## n8n workflows

Workflow exports are in `N8N-WF/`. Import them from the n8n editor (Workflows, Import from file).

| File | Trigger | Purpose |
|---|---|---|
| `WF1_Daily_Food_Surplus_Prediction.json` | Schedule, 06:00 | Plan, predict, validate, save, flag at-risk items |
| `WF2_Morning_Charity_Notification_v3.json` | Schedule, 07:00 and 10:00 | Notify charities by Telegram and email, collect their answer through a webhook |
| `WF3_Actual_Surplus_v2.json` | Webhook | Validate and save actuals, flag large gaps, alert admin |
| `WF4_Smart_Donation_Matching.json` | Manual | Run matching and log the result |
| `WF5_Charity_Confirmation_Pickup.json` | Webhooks | Record charity response and pickup confirmation |
| `WF6_Daily_Reporting_Analytics.json` | Schedule, 00:05 (and manual) | Build and email the daily report |

The workflows call the backend at `http://host.docker.internal:8000` and the ML API at `http://host.docker.internal:8001`, which assumes n8n runs in Docker. Change these URLs if your setup differs. You will need to create credentials for Telegram, Gmail and, for WF3, Header Auth.

## API overview

Interactive docs are at `http://localhost:8000/docs` once the backend is running. The main groups:

| Group | Examples |
|---|---|
| Reference | `GET /restaurants`, `/food-items`, `/food-rules`, `/charities`, `/charities/distances` |
| Predictions | `GET /sales/planned-production`, `POST /predictions`, `POST /predictions/run`, `GET /predictions/surplus-summary` |
| Charities | `GET /charities/suitable`, `POST /charities/{id}/availability` |
| Actuals | `POST /sales/actual`, `GET /sales/actual` |
| Matching and donations | `POST /matching/run`, `GET /donations`, `POST /donations/{id}/respond`, `/reoffer`, `/pickup` |
| Reports | `GET /reports/summary`, `/reports/daily`, `/reports/prediction-accuracy` |
| Monitoring | `GET /health`, `GET /health/ml`, `POST` and `GET /logs` |
| Assistant | `GET /assistant/context` |

The full endpoint table with workflow mapping is in [`backend/README.md`](backend/README.md). The ML service exposes `POST /predict`, `GET /health` and `GET /model-info` on port 8001.

## Getting started

### Prerequisites

- Python 3.12
- Node.js 20 or newer and pnpm
- n8n (optional, only needed for the automations)

### 1. Clone and enter the project

```bash
git clone <your-repo-url>
cd Food-Rescue
```

### 2. Start the ML API

```bash
cd machine-learning
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn api:app --reload --port 8001
```

### 3. Start the backend

In a second terminal:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The first start creates `food_rescue.db` and loads the CSVs from `data/`. To reseed from scratch:

```bash
python -m database.seed --reset
```

No ML API running yet? Start the backend with `ML_MOCK=true` and it will use mock predictions.

### 4. Start the frontend

In a third terminal:

```bash
cd FrontEnd
pnpm install
pnpm dev
```

Open `http://localhost:3000`. If `BACKEND_URL` is not set, the app runs on built-in mock data, so you can explore the UI without the other services.

### 5. Connect n8n (optional)

1. Import the six files from `N8N-WF/`.
2. Add Telegram, Gmail and Header Auth credentials.
3. Check the base URLs inside the HTTP Request nodes.
4. Activate WF1, WF2, WF3, WF5 and WF6. Run WF4 manually after actuals are in.

### Demo data for WF3

```bash
python backend/demo/generate_demo_actuals.py --date 2026-12-10
python backend/demo/send_actuals_to_n8n.py \
  --webhook-url "https://YOUR-N8N/webhook/actual-surplus" \
  --header-name "X-Webhook-Secret" \
  --header-value "YOUR_SECRET"
```

The generated payloads are simulated outcomes copied from the latest matching weekday in the history. They are not model predictions.

## Configuration

**Backend** (environment variables, see `backend/.env.example`)

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | local SQLite file | Use `postgresql+psycopg2://...` for PostgreSQL or Supabase |
| `DATA_DIR` | `../data` | Where the seed CSVs live |
| `AUTO_SEED` | `true` | Load CSVs on first start |
| `ML_API_URL` | `http://localhost:8001` | ML prediction service |
| `ML_MOCK` | `false` | Use mock predictions when the ML API is down |
| `API_KEY` | empty | When set, requests need an `X-API-Key` header. Empty means auth is off. |
| `CORS_ORIGINS` | `localhost:5173,localhost:3000` | Allowed browser origins |

**Frontend** (`FrontEnd/.env.local`)

| Variable | Description |
|---|---|
| `BACKEND_URL` | Backend address, for example `http://localhost:8000`. Leave unset for mock data. |
| `BACKEND_API_KEY` | Same value as the backend `API_KEY` |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini key for the Mandy assistant |

## Testing

```bash
cd backend
pytest -q
```

The test runs the full flow from prediction to pickup. To confirm the backend is using real model predictions and not mocks:

```bash
python verify_live_ml.py
```

It starts the ML API on a free port, runs the backend against a temporary database, requests all 36 planned items (12 items across 3 shifts) and checks that the saved predictions are readable.

## Data

All data is synthetic and generated by `generate_data.py` (also available as `restaurants_data.ipynb`).

| File | Rows | Content |
|---|---|---|
| `restaurants.csv` | 6 | Restaurants and daily production targets |
| `food_items.csv` | 12 | Menu items with default storage |
| `charities.csv` | 4 | Capacity, accepted categories, pickup windows, priority |
| `restaurant_charity_distances.csv` | 24 | Distance in km and travel minutes |
| `food_eligibility_rules.csv` | 3 | Safety rules |
| `historical_sales.csv` | 4,320 | 120 days x 12 items x 3 shifts, 2026-08-05 to 2026-12-02 |

Assumptions used in the generator:

- Weekend means Friday and Saturday. Thursday has a mild demand bump.
- Shift share of daily production: Morning 25%, Afternoon 30%, Evening 45%.
- About 8% noise on demand, and about 8% of rows simulate a storage lapse (room temperature, so ineligible).

See [`documentation/data_dictionary.md`](documentation/data_dictionary.md) for column definitions.

## Limitations

- The model is trained on synthetic data in which sales depend on the production quantity. Expect different results on real sales history.
- Linear Regression won on this dataset. A richer real dataset may favor other models, which the training script will pick up automatically.
- WF4 (matching) is triggered manually in the exported workflow. Scheduling it is a small change once actuals arrive on a fixed timetable.
- Authentication is a shared API key. There is no per-user login yet.
- Distances and travel times are static values from a CSV, not live routing.
- No license file is included yet.

## Security notes

- Never commit `.env.local` or any real API key. Rotate a key if it has been shared.
- `charities.csv` holds contact fields (email, Telegram chat ID). Replace them with placeholders before publishing the repository.
- Set `API_KEY` on the backend and `BACKEND_API_KEY` on the frontend for any deployment beyond local development.
- Use a Header Auth secret on the WF3 webhook.

## Contributors

- Malak Kazzafy ([@malakkazzafy](https://github.com/malakkazzafy))
- Alaa Ahmed ([@alaaelagaty](https://github.com/Alaa-Elagaty))
- Shahd Hatem
- Sara Khalid
- Sherry Magdy
