"""Food Rescue AI - Backend API (FastAPI).
Run:  uvicorn main:app --reload --port 8000      Docs: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager
import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

import config
from api import assistant, charities, donations, logs, predictions, reference, reports, sales
from database.db import Base, engine
from database.seed import seed_if_empty


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    if config.AUTO_SEED:
        try:
            seed_if_empty()
        except FileNotFoundError as e:
            print("WARNING: not seeded ->", e)
    yield


app = FastAPI(title="Food Rescue AI - Backend API", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
for r in (reference.router, charities.router, predictions.router, sales.router, donations.router,
          reports.router, logs.router, assistant.router):
    app.include_router(r)


@app.exception_handler(IntegrityError)
async def _integrity(request: Request, exc: IntegrityError):   # duplicate events never create duplicate records
    return JSONResponse(status_code=409, content={"detail": "duplicate or conflicting record"})


@app.get("/health", tags=["monitoring"])
def health():
    return {"status": "ok", "ml_mock": config.ML_MOCK, "auth": bool(config.API_KEY)}


@app.get("/health/ml", tags=["monitoring"])
def health_ml():
    if config.ML_MOCK:
        return {"status": "mock"}
    try:
        return httpx.get(f"{config.ML_API_URL}/health", timeout=5).json()
    except httpx.HTTPError as e:
        return JSONResponse(status_code=502, content={"status": "down", "detail": str(e)})
