"""Steps 6-7: train ALL candidates (baseline included), compare on unseen data, deploy the true best."""
import json
from datetime import datetime
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error
from sklearn.pipeline import Pipeline

from baseline_model import GroupAverageBaseline
from data_preparation import FEATURES, TARGET, ROOT, TEST_DAYS, load_data, make_preprocessor, time_split

OUT_MODELS = ROOT / "machine-learning" / "models"
OUT_RESULTS = ROOT / "machine-learning" / "results"
BASELINE = "Baseline (group average)"


def build_candidates() -> dict:
    """Every candidate has fit(X, y) / predict(X). The baseline competes on equal terms."""
    c = {
        BASELINE: GroupAverageBaseline(),
        "Linear Regression": Pipeline([("prep", make_preprocessor()), ("model", LinearRegression())]),
        "Random Forest": Pipeline([("prep", make_preprocessor()),
                                   ("model", RandomForestRegressor(n_estimators=200, min_samples_leaf=10,
                                                                   random_state=42, n_jobs=-1))]),
        "Gradient Boosting": Pipeline([("prep", make_preprocessor()),
                                       ("model", GradientBoostingRegressor(n_estimators=150, max_depth=2,
                                                                           learning_rate=0.05, loss="huber",
                                                                           random_state=42))]),
    }
    try:  # optional
        from xgboost import XGBRegressor
        c["XGBoost"] = Pipeline([("prep", make_preprocessor()),
                                 ("model", XGBRegressor(n_estimators=300, max_depth=4, learning_rate=0.05, random_state=42))])
    except ImportError:
        pass
    return c


def predict_sales(model, X: pd.DataFrame) -> np.ndarray:
    """Predicted sales, clipped to [0, quantity_produced] (can't sell more than you cook)."""
    return np.clip(model.predict(X), 0, X["quantity_produced"].values)


def main():
    df = load_data()
    train, test = time_split(df)
    print(f"train rows: {len(train)} | test rows: {len(test)} | test period: "
          f"{test.date.min().date()} -> {test.date.max().date()}")

    rows, naive_best = [], None
    for name, model in build_candidates().items():
        model.fit(train[FEATURES], train[TARGET])
        pred = predict_sales(model, test[FEATURES])
        rows.append({"model": name,
                     "MAE_sales": mean_absolute_error(test[TARGET], pred),
                     # surplus = produced - sold, so its MAE equals the sales MAE
                     "MAE_surplus": mean_absolute_error(test["quantity_produced"] - test[TARGET],
                                                        test["quantity_produced"] - pred)})
    results = pd.DataFrame(rows).round(3).sort_values("MAE_sales").reset_index(drop=True)
    results["rank"] = results.index + 1
    print("\n", results.to_string(index=False))

    best_name = results.loc[0, "model"]                       # lowest MAE wins, baseline included
    best_mae = float(results.loc[0, "MAE_sales"])
    base_mae = float(results.loc[results.model == BASELINE, "MAE_sales"].iloc[0])
    best_ml = results[results.model != BASELINE].iloc[0]
    print(f"\nDeployed model: {best_name} (MAE = {best_mae:.3f} meals)")
    if best_name == BASELINE:
        print(f"No ML model beat the baseline (best ML: {best_ml['model']} at {best_ml['MAE_sales']:.3f}). "
              "Deploying the baseline is the honest choice: data noise (~8%) sets the error floor.")

    # refit the winner on ALL data, then save
    final = build_candidates()[best_name]
    final.fit(df[FEATURES], df[TARGET])
    OUT_MODELS.mkdir(exist_ok=True); OUT_RESULTS.mkdir(exist_ok=True)
    joblib.dump(final, OUT_MODELS / "best_model.joblib")
    results.to_csv(OUT_RESULTS / "model_comparison.csv", index=False)
    with open(OUT_MODELS / "model_info.json", "w") as f:
        json.dump({"model_name": best_name, "target": TARGET, "features": FEATURES,
                   "mae_sales_test": best_mae, "baseline_mae_test": base_mae,
                   "best_ml_model": best_ml["model"], "best_ml_mae_test": float(best_ml["MAE_sales"]),
                   "beats_baseline": bool(best_name != BASELINE),
                   "trained_on_rows": int(len(df)), "test_days": TEST_DAYS,
                   "trained_at": datetime.now().strftime("%Y-%m-%d %H:%M")}, f, indent=2)


if __name__ == "__main__":
    main()
