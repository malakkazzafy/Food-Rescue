from typing import Optional
from fastapi import Header, HTTPException
from sqlalchemy import inspect
import config


def require_key(x_api_key: Optional[str] = Header(default=None)):
    if config.API_KEY and x_api_key != config.API_KEY:
        raise HTTPException(401, "invalid or missing X-API-Key")


def row(o) -> dict:
    return {c.key: getattr(o, c.key) for c in inspect(o).mapper.column_attrs}
