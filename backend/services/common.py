from datetime import time
from sqlalchemy import inspect


def row(o):
    """SQLAlchemy object -> dict."""
    return {c.key: getattr(o, c.key) for c in inspect(o).mapper.column_attrs}


def hm(s: str) -> time:
    h, m = s.split(":")
    return time(int(h), int(m))
