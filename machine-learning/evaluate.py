"""Steps 7/15: fair evaluation of the deployed model: retrain on train only, test on unseen days."""
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from data_preparation import FEATURES, TARGET, ROOT, load_data, time_split
from train_model import build_candidates, predict_sales

OUT = ROOT / "machine-learning" / "results"


def main():
    name = json.load(open(ROOT / "machine-learning" / "models" / "model_info.json"))["model_name"]
    train, test = time_split(load_data())
    model = build_candidates()[name].fit(train[FEATURES], train[TARGET])
    test = test.assign(pred=predict_sales(model, test[FEATURES]))
    test["abs_err"] = (test.pred - test[TARGET]).abs()
    test["surplus_true"] = test.quantity_produced - test[TARGET]
    test["surplus_pred"] = test.quantity_produced - test.pred

    print(f"Model: {name} | overall MAE: {test.abs_err.mean():.3f} meals")
    by_rest = test.groupby("restaurant_id").abs_err.mean().round(2).rename("MAE_by_restaurant")
    by_shift = test.groupby("shift").abs_err.mean().round(2).rename("MAE_by_shift")
    print("\n", by_rest.to_string(), "\n\n", by_shift.to_string())
    # daily total surplus per restaurant (what n8n actually uses)
    day = test.groupby(["restaurant_id", "date"])[["surplus_true", "surplus_pred"]].sum()
    print("\nDaily surplus per restaurant, MAE: %.2f meals" % (day.surplus_true - day.surplus_pred).abs().mean())
    pd.concat([by_rest, by_shift], axis=1).to_csv(OUT / "mae_breakdown.csv")

    plt.figure(figsize=(6, 6))
    plt.scatter(test[TARGET], test.pred, alpha=0.4)
    lim = [0, max(test[TARGET].max(), test.pred.max())]
    plt.plot(lim, lim, "r--", label="perfect")
    plt.xlabel("Actual sold"); plt.ylabel("Predicted sold"); plt.title(f"{name}: actual vs predicted")
    plt.legend(); plt.tight_layout(); plt.savefig(OUT / "actual_vs_predicted.png", dpi=120)


if __name__ == "__main__":
    main()
