"""Baseline model = average sold per (food, shift, day_of_week). Same fit/predict API as sklearn,
so it can be compared with, selected over, and deployed like any other model."""
import numpy as np
from sklearn.base import BaseEstimator, RegressorMixin


class GroupAverageBaseline(BaseEstimator, RegressorMixin):
    KEYS = ["food_id", "shift", "day_of_week"]

    def fit(self, X, y):
        d = X[self.KEYS].copy()
        d["y"] = np.asarray(y)
        self.full_ = d.groupby(self.KEYS)["y"].mean().to_dict()                    # (food, shift, dow)
        self.partial_ = d.groupby(["food_id", "shift"])["y"].mean().to_dict()      # fallback 1
        self.global_ = float(d["y"].mean())                                        # fallback 2
        return self

    def predict(self, X):
        out = []
        for f, s, dw in zip(X["food_id"], X["shift"], X["day_of_week"]):
            out.append(self.full_.get((f, s, dw), self.partial_.get((f, s), self.global_)))
        return np.array(out, dtype=float)
