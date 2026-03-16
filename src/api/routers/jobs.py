"""Jobs router — CRUD + background fetch endpoints."""

from __future__ import annotations

import tempfile
import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from src.api.dependencies import (
    build_job_service_no_driver,
    build_job_service_with_driver,
    get_job_store,
)
from src.api.task_store import task_store
from src.job import Job

router = APIRouter(prefix="/jobs", tags=["jobs"])


# ---------------------------------------------------------------------------
# Request / response models
# ---------------------------------------------------------------------------


class UrlBody(BaseModel):
    url: str


class ManualJobBody(BaseModel):
    role: str = ""
    company: str = ""
    location: str = ""
    link: str = ""
    apply_method: str = ""
    description: str = ""
    summarize_job_description: str = ""
    recruiter_link: str = ""


class TaskCreated(BaseModel):
    task_id: str


class AppliedBody(BaseModel):
    applied: bool


# MIME types for each source_type
_MIME_MAP: dict[str, str] = {
    "html": "text/html",
    "pdf": "application/pdf",
    "text": "text/plain",
    "screenshot": "image/png",
}


# ---------------------------------------------------------------------------
# Background task runners
# ---------------------------------------------------------------------------


def _run_fetch_url(task_id: str, url: str) -> None:
    """Background function: fetch a job from a URL via Selenium + LLM."""
    task_store.update(task_id, status="running")
    try:
        job_service = build_job_service_with_driver()
        job = job_service.fetch_from_url(url)
        task_store.update(task_id, status="done", result=get_job_store().to_dict(job))
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


def _run_fetch_file(task_id: str, tmp_path: str) -> None:
    """Background function: parse a local job file via LLM."""
    task_store.update(task_id, status="running")
    try:
        job_service = build_job_service_no_driver()
        job = job_service.fetch_from_file(tmp_path)
        task_store.update(task_id, status="done", result=get_job_store().to_dict(job))
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))
    finally:
        Path(tmp_path).unlink(missing_ok=True)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/from-url", response_model=TaskCreated, status_code=202)
def fetch_from_url(body: UrlBody, background_tasks: BackgroundTasks) -> TaskCreated:
    """Kick off a background Selenium+LLM fetch for the given job URL."""
    task = task_store.create()
    background_tasks.add_task(_run_fetch_url, task.id, body.url)
    return TaskCreated(task_id=task.id)


@router.post("/from-file", response_model=TaskCreated, status_code=202)
async def fetch_from_file(background_tasks: BackgroundTasks, file: UploadFile) -> TaskCreated:
    """Upload a PDF/image/HTML job file and parse it in the background."""
    # Save to a temp file so the background thread can read it
    suffix = Path(file.filename or "upload").suffix or ".bin"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    contents = await file.read()
    tmp.write(contents)
    tmp.close()

    task = task_store.create()
    background_tasks.add_task(_run_fetch_file, task.id, tmp.name)
    return TaskCreated(task_id=task.id)


@router.post("/manual", status_code=201)
def add_manual(body: ManualJobBody) -> dict:
    """Synchronously add a manually entered job to the database."""
    job = Job(
        role=body.role,
        company=body.company,
        location=body.location,
        link=body.link or f"manual://{uuid.uuid4()}",
        apply_method=body.apply_method,
        description=body.description,
        summarize_job_description=body.summarize_job_description,
        recruiter_link=body.recruiter_link,
    )
    store = get_job_store()
    store.save(job)
    return store.to_dict(job)


@router.get("", status_code=200)
def list_jobs() -> list[dict]:
    """Return all stored jobs serialised to the frontend ``Job`` schema."""
    store = get_job_store()
    return [store.to_dict(job) for job in store.list_all()]


@router.delete("/{job_id}", status_code=204)
def delete_job(job_id: str) -> None:
    """Delete a job by its MD5-hash-prefix ``job_id``."""
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    store.delete_by_url(job.link)


@router.patch("/{job_id}/applied", status_code=200)
def set_applied(job_id: str, body: AppliedBody) -> dict:
    """Toggle the applied status for the job identified by *job_id*."""
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    store.set_applied(job_id, body.applied)
    job.applied = body.applied
    return store.to_dict(job)


@router.get("/{job_id}/raw-content")
def get_raw_content(job_id: str) -> FileResponse:
    """Serve the original job description file (PDF, HTML, text, image).

    This is used for jobs added via file upload or copy-paste, whose ``link``
    is a ``local://`` or ``manual://`` pseudo-URL that cannot be opened as a
    real hyperlink.
    """
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    if not job.raw_content_path:
        raise HTTPException(status_code=404, detail="No source file stored for this job")
    raw_path = Path(job.raw_content_path)
    if not raw_path.exists():
        raise HTTPException(status_code=404, detail="Source file not found on disk")
    media_type = _MIME_MAP.get(job.source_type, "application/octet-stream")
    return FileResponse(raw_path, media_type=media_type)
