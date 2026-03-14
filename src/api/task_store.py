"""In-memory task registry for tracking background (Selenium) operations."""

from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass
from typing import Any, Literal

TaskStatus = Literal["pending", "running", "done", "error"]


@dataclass
class TaskEntry:
    id: str
    status: TaskStatus = "pending"
    result: dict[str, Any] | None = None
    error: str | None = None


class TaskStore:
    """Thread-safe in-memory store for background task state."""

    def __init__(self) -> None:
        self._tasks: dict[str, TaskEntry] = {}
        self._lock = threading.Lock()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def create(self, task_id: str | None = None) -> TaskEntry:
        """Register a new task with status ``pending`` and return it."""
        tid = task_id or uuid.uuid4().hex
        entry = TaskEntry(id=tid)
        with self._lock:
            self._tasks[tid] = entry
        return entry

    def get(self, task_id: str) -> TaskEntry | None:
        """Return the task entry for *task_id*, or ``None`` if not found."""
        with self._lock:
            return self._tasks.get(task_id)

    def update(
        self,
        task_id: str,
        *,
        status: TaskStatus | None = None,
        result: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        """Patch one or more fields of an existing task entry."""
        with self._lock:
            entry = self._tasks.get(task_id)
            if entry is None:
                return
            if status is not None:
                entry.status = status
            if result is not None:
                entry.result = result
            if error is not None:
                entry.error = error


# Module-level singleton shared by all routers
task_store = TaskStore()
