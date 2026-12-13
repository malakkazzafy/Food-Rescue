"""Step 5: load data, build features, split by time (shared by train / evaluate / predict)."""
from pathlib import Path
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder

ROOT = Path(__file__).resolve().parent.parent
SALES_CSV = ROOT / "data" / "historical_sales" / "historical_sales.csv"

CATEGORICAL = ["restaurant_id", "food_id", "shift", "day_of_week"]
NUMERIC = ["is_weekend", "quantity_produced", "selling_price"]
FEATURES = CATEGORICAL + NUMERIC
TARGET = "quantity_sold"          # what we predict
TEST_DAYS = 20                    # last 20 days = unseen test set


def load_data() -> pd.DataFrame:
    df = pd.read_csv(SALES_CSV, parse_dates=["date"])
    df = df.dropna(subset=FEATURES + [TARGET])            # cleaning: drop missing rows
    df = df[(df.quantity_sold >= 0) & (df.quantity_produced > 0)]  # drop invalid rows
    return df.sort_values("date").reset_index(drop=True)


def time_split(df: pd.DataFrame, test_days: int = TEST_DAYS):
    """Time-based split: train on the past, test on the most recent days (like real forecasting)."""
    cutoff = df["date"].max() - pd.Timedelta(days=test_days - 1)
    return df[df.date < cutoff].copy(), df[df.date >= cutoff].copy()


def make_preprocessor() -> ColumnTransformer:
    """One-hot encode categories (models only understand numbers); keep numeric columns as is."""
    return ColumnTransformer(
        [("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)],
        remainder="passthrough",
    )
