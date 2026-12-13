"""Central config + business rules (Team Rule #6: keep rules in ONE place)."""
import os
from pathlib import Path

BASE = Path(__file__).resolve().parent
# SQLite by default (zero setup). For Supabase/PostgreSQL set DATABASE_URL=postgresql+psycopg2://user:pass@host/db
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE / 'food_rescue.db'}")
DATA_DIR = Path(os.getenv("DATA_DIR", BASE.parent / "data"))
AUTO_SEED = os.getenv("AUTO_SEED", "true").lower() == "true"

ML_API_URL = os.getenv("ML_API_URL", "http://localhost:8001")
ML_MOCK = os.getenv("ML_MOCK", "false").lower() == "true"   # use when the ML API is not running
API_KEY = os.getenv("API_KEY", "")                          # empty = auth disabled (dev). n8n sends X-API-Key.
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

# cooking time per shift (same as generate_data.py) -> deadline = prep + max_safe_hours (from food_eligibility_rules.csv)
PREP_HOURS = {"Morning": 11, "Afternoon": 15, "Evening": 19}
DEFAULT_EARLIEST_PICKUP = "16:30"

FLAG_DIFF_MEALS = 8      # |actual - predicted surplus| >= this -> flagged in WF3
AT_RISK_MIN = 5          # expected surplus (meals) per item to count as "at risk"
MAX_KM = 30.0
MATCH_WEIGHTS = {"distance": 0.35, "capacity": 0.25, "priority": 0.25, "time_slack": 0.15}
