
## Verify the real ML-to-backend connection

From the `backend/` directory, run:

```bash
python verify_live_ml.py
```

This starts the ML API on a free local port, explicitly disables mock predictions,
starts the backend against a temporary database, requests all 36 planned items,
and verifies that real model predictions are saved and readable.

## Retrain and evaluate the model

From the project root:

```bash
python generate_data.py
cd machine-learning
python train_model.py
python evaluate.py
python test_api.py
```

The synthetic demand generator makes sales depend on the known production quantity.
This aligns the target with information available to the forecasting model. The
training script still compares every ML candidate against a simple baseline and
selects the lowest-MAE model; it does not force an ML model to win.

## Latest validation snapshot

On the regenerated synthetic dataset (4,320 rows; final 20 days held out):

- Selected model: Linear Regression
- ML test MAE: 3.102 meals
- Baseline test MAE: 3.515 meals
- Improvement over baseline: approximately 11.8%

These are results for this synthetic dataset and fixed chronological split, not a
claim of real-world performance. Re-run the training script after changing data or
features and report the resulting comparison.
