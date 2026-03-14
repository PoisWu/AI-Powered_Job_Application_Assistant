"""Task-polling router — GET /api/tasks/{task_id}."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.api.task_store import TaskEntry, task_store

router = APIRouter(prefix="/tasks", tags=["tasks"])


class TaskResponse(BaseModel):
    id: str
    status: str
    result: dict | None = None
    error: str | None = None


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(task_id: str) -> TaskEntry:
    """Return the current status of a background task."""
    entry = task_store.get(task_id)
    if entry is None:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    return entry
