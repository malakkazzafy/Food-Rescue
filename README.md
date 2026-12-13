# Food Rescue AI

Food Rescue AI helps restaurants predict potential food surplus, identify safe donations, and coordinate pickups with charities. The repository contains a Next.js interface, a FastAPI backend, a demand-prediction service, datasets, and n8n workflows.

## Repository layout

- `app/`, `components/`, `lib/`, `public/` — root Next.js frontend.
- `FrontEnd/` — another copy of the frontend source. Several files are identical to the root copy; keep both until the deployment/build entry point is confirmed.
- `backend/` — FastAPI application, database models, services, and API tests.
- `machine-learning/` — data preparation, model training, evaluation, and prediction API.
- `data/` — CSV reference data and historical sales.
- `N8N-WF/` — the six automation workflows (WF1–WF6).
- `generate_data.py` — generates the synthetic dataset.
- `documentation/` — data dictionary and supporting documentation.

## Requirements

- Node.js and pnpm (the frontend package specifies pnpm 12.3.4).
- Python 3.10+ (use a virtual environment).
- n8n, if you want to run the automation workflows.

## Run the frontend

From the repository root:

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. To create a production build, run `pnpm build`.

## Run the backend

From the repository root:

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Open http://localhost:8000/docs for the API documentation. On first start, the backend creates its SQLite database and loads the CSV files from `../data`. See [backend/README.md](backend/README.md) for database, authentication, workflow endpoints, and test details.

## Run the machine-learning service

The backend expects the ML API on port 8001. From the repository root:

```bash
cd machine-learning
pip install -r requirements.txt
uvicorn api:app --reload --port 8001
```

If the ML service is unavailable during backend development, the backend supports `ML_MOCK=true` as described in its README.

## Generate data, train, and evaluate

From the repository root:

```bash
python generate_data.py
cd machine-learning
python train_model.py
python evaluate.py
python test_api.py
```

The dataset is synthetic. Model metrics are useful for validating this prototype, not proof of real-world forecasting performance.

## Verify the real ML-to-backend connection

From the `backend/` directory:

```bash
python verify_live_ml.py
```

This starts the ML API on a free local port, disables mock predictions, starts the backend against a temporary database, requests all 36 planned items, and verifies that real predictions are saved and readable.

## Latest validation snapshot

On the regenerated synthetic dataset (4,320 rows; final 20 days held out):

- Selected model: Linear Regression
- ML test MAE: 3.102 meals
- Baseline test MAE: 3.515 meals
- Improvement over baseline: approximately 11.8%

These results apply to this synthetic dataset and fixed chronological split. Re-run training after changing data or features and report the resulting comparison.

## Important repository hygiene

- Do not commit `.env` files, local SQLite databases, Python caches, virtual environments, or generated build output. The root `.gitignore` already excludes these.
- The root frontend and `FrontEnd/` contain many identical files, but also have some differences. Do not delete either copy until the deployment root and active frontend workflow have been confirmed.
- `restaurants_data.ipynb` contains an older copy of the data-generation logic. Use `generate_data.py` as the canonical generator; update or retire the notebook only after confirming it is not needed by the team.
- Keep the six n8n workflow JSON files: they represent different stages of the process, not duplicate workflows.
