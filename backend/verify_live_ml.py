"""End-to-end verification: real ML API -> backend -> database.

Run from backend/: python verify_live_ml.py
This deliberately sets ML_MOCK=false and starts the actual ML FastAPI service.
"""
from __future__ import annotations

import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
ML_DIR = ROOT / "machine-learning"
BACKEND_DIR = ROOT / "backend"


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def wait_for_ml(url: str, process: subprocess.Popen, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    last_error: Exception | None = None
    while time.time() < deadline:
        if process.poll() is not None:
            raise RuntimeError("ML API exited before becoming ready")
        try:
            with urlopen(f"{url}/health", timeout=1) as response:
                if response.status == 200:
                    return
        except (URLError, TimeoutError, OSError) as exc:
            last_error = exc
        time.sleep(0.25)
    raise RuntimeError(f"ML API did not become ready: {last_error}")


def main() -> None:
    port = free_port()
    ml_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["PYTHONPATH"] = str(ML_DIR)
    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "api:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=ML_DIR,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.STDOUT,
    )

    try:
        wait_for_ml(ml_url, process)

        # Set backend configuration before importing the FastAPI app.
        with tempfile.TemporaryDirectory(prefix="food-rescue-live-ml-") as tmp:
            os.environ["DATABASE_URL"] = f"sqlite:///{Path(tmp) / 'integration.db'}"
            os.environ["ML_API_URL"] = ml_url
            os.environ["ML_MOCK"] = "false"
            os.environ["AUTO_SEED"] = "true"
            sys.path.insert(0, str(BACKEND_DIR))
            from fastapi.testclient import TestClient
            from main import app

            with TestClient(app) as client:
                planned = client.get("/sales/planned-production?date=2026-12-04")
                assert planned.status_code == 200, planned.text
                items = planned.json()["items"]
                assert len(items) == 36, f"Expected 36 planned items, got {len(items)}"

                result = client.post("/predictions/run", json={"date": "2026-12-04"})
                assert result.status_code == 200, result.text
                payload = result.json()
                assert payload["saved"] == 36, payload
                assert payload["predictions"], "Backend saved no predictions"
                model_names = {p["model_name"] for p in payload["predictions"]}
                assert "mock" not in model_names, f"Mock model was used: {model_names}"
                assert len(model_names) == 1, f"Inconsistent model names: {model_names}"
                assert all(p["predicted_sales"] + p["expected_surplus"] == p["quantity_produced"]
                           for p in payload["predictions"])

                # Confirm the saved records can be read back from the backend DB.
                saved = client.get("/predictions?date=2026-12-04")
                assert saved.status_code == 200 and len(saved.json()) == 36, saved.text
                print("PASS: real ML API -> backend -> database")
                print(f"Model: {next(iter(model_names))}")
                print(f"Saved predictions: {payload['saved']}")
                print(f"Total expected surplus: {payload['total_expected_surplus']} meals")

            # Close SQLAlchemy's pooled SQLite connections before the temporary
            # directory is removed. Windows cannot delete an open SQLite file.
            from database.db import engine
            engine.dispose(close=True)
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


if __name__ == "__main__":
    main()
