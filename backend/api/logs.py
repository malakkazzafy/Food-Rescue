from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from api.deps import require_key, row
from database.db import get_db
from models.schemas import LogIn
from models.tables import WorkflowLog

router = APIRouter(prefix="/logs", tags=["monitoring"], dependencies=[Depends(require_key)])


@router.post("")
def add_log(body: LogIn, db: Session = Depends(get_db)):
    x = WorkflowLog(**body.model_dump())
    db.add(x)
    db.commit()
    return row(x)


@router.get("")
def list_logs(workflow: str | None = None, status: str | None = None, limit: int = 100, db: Session = Depends(get_db)):
    q = db.query(WorkflowLog)
    if workflow:
        q = q.filter_by(workflow=workflow)
    if status:
        q = q.filter_by(status=status)
    return [row(x) for x in q.order_by(WorkflowLog.id.desc()).limit(min(limit, 1000))]
