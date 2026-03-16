"""Document generation router — resume and cover letter endpoints."""

from __future__ import annotations

import base64
import re
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel

from src.api.dependencies import OUTPUT_PATH, build_resume_service, get_app_config, get_job_store
from src.api.task_store import task_store

router = APIRouter(tags=["documents"])


def _safe_name(s: str) -> str:
    """Return a filesystem-safe version of *s* (max 50 chars)."""
    cleaned = re.sub(r"[^a-zA-Z0-9_\-]", "_", s).strip("_")
    return cleaned[:50] if cleaned else "unknown"


def _local_path_from_url(file_url: str) -> Path:
    """Convert a ``/files/...`` URL to the corresponding filesystem path."""
    rel = file_url.removeprefix("/files/")
    return OUTPUT_PATH / rel


class TaskCreated(BaseModel):
    task_id: str


# ---------------------------------------------------------------------------
# Background task runners
# ---------------------------------------------------------------------------


def _write_pdf(pdf_base64: str, dest: Path) -> None:
    """Decode a base64 PDF and write it to *dest*."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(base64.b64decode(pdf_base64))


def _run_generate_resume(task_id: str, job_id: str) -> None:
    """Background: generate a tailored resume PDF for the given job."""
    task_store.update(task_id, status="running")
    try:
        store = get_job_store()
        job = store.find_by_job_id(job_id)
        if job is None:
            raise ValueError(f"Job not found: {job_id}")

        service = build_resume_service()
        pdf_b64, folder = service.create_resume_pdf_tailored(job)

        filename = f"{_safe_name(job.company)}_{_safe_name(job.role)}_resume_tailored.pdf"
        dest = OUTPUT_PATH / folder / filename
        _write_pdf(pdf_b64, dest)

        file_url = f"/files/{folder}/{filename}"
        # Persist path + snapshot back to the DB
        job.resume_path = file_url
        job.resume_snapshot = f"{job.company}|{job.role}"
        store.save(job)

        task_store.update(
            task_id,
            status="done",
            result={"file_url": file_url, "job": store.to_dict(job)},
        )
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


def _run_generate_cover_letter(task_id: str, job_id: str) -> None:
    """Background: generate a tailored cover letter PDF for the given job."""
    task_store.update(task_id, status="running")
    try:
        store = get_job_store()
        job = store.find_by_job_id(job_id)
        if job is None:
            raise ValueError(f"Job not found: {job_id}")

        service = build_resume_service()
        pdf_b64, folder = service.create_cover_letter(job)

        filename = f"{_safe_name(job.company)}_{_safe_name(job.role)}_cover_letter_tailored.pdf"
        dest = OUTPUT_PATH / folder / filename
        _write_pdf(pdf_b64, dest)

        file_url = f"/files/{folder}/{filename}"
        # Persist path + snapshot back to the DB
        job.cover_letter_path = file_url
        job.cover_letter_snapshot = f"{job.company}|{job.role}"
        store.save(job)

        task_store.update(
            task_id,
            status="done",
            result={"file_url": file_url, "job": store.to_dict(job)},
        )
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


def _run_generate_base_resume(task_id: str) -> None:
    """Background: generate an un-tailored base resume PDF."""
    task_store.update(task_id, status="running")
    try:
        service = build_resume_service()
        pdf_b64 = service.create_resume_pdf()

        # Build a descriptive filename using the person's name
        try:
            cfg = get_app_config()
            pi = cfg.resume_object.personal_information
            name_parts = filter(None, [pi.name, pi.surname])
            person = "_".join(_safe_name(p) for p in name_parts) or "base"
        except Exception:
            person = "base"

        filename = f"{person}_base_resume.pdf"
        dest = OUTPUT_PATH / filename
        _write_pdf(pdf_b64, dest)
        file_url = f"/files/{filename}"

        task_store.update(
            task_id,
            status="done",
            result={"file_url": file_url},
        )
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/jobs/{job_id}/generate-resume", response_model=TaskCreated, status_code=202)
def generate_resume(
    job_id: str,
    background_tasks: BackgroundTasks,
    force: bool = Query(default=False, description="Bypass cache and regenerate even if a file exists"),
) -> TaskCreated:
    """Kick off a background task to generate a tailored resume for *job_id*.

    If a resume file already exists on disk the cached result is returned
    immediately without spawning a new LLM task.
    Pass ``force=true`` to bypass the cache and regenerate.
    """
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")

    # Return cached task if the file already exists on disk (unless force=true)
    if not force and job.resume_path:
        local_path = _local_path_from_url(job.resume_path)
        if local_path.exists():
            task = task_store.create()
            task_store.update(
                task.id,
                status="done",
                result={"file_url": job.resume_path, "job": store.to_dict(job), "cached": True},
            )
            return TaskCreated(task_id=task.id)

    task = task_store.create()
    background_tasks.add_task(_run_generate_resume, task.id, job_id)
    return TaskCreated(task_id=task.id)


@router.post("/jobs/{job_id}/generate-cover-letter", response_model=TaskCreated, status_code=202)
def generate_cover_letter(
    job_id: str,
    background_tasks: BackgroundTasks,
    force: bool = Query(default=False, description="Bypass cache and regenerate even if a file exists"),
) -> TaskCreated:
    """Kick off a background task to generate a tailored cover letter for *job_id*.

    If a cover letter file already exists on disk the cached result is returned
    immediately without spawning a new LLM task.
    Pass ``force=true`` to bypass the cache and regenerate.
    """
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")

    # Return cached task if the file already exists on disk (unless force=true)
    if not force and job.cover_letter_path:
        local_path = _local_path_from_url(job.cover_letter_path)
        if local_path.exists():
            task = task_store.create()
            task_store.update(
                task.id,
                status="done",
                result={"file_url": job.cover_letter_path, "job": store.to_dict(job), "cached": True},
            )
            return TaskCreated(task_id=task.id)

    task = task_store.create()
    background_tasks.add_task(_run_generate_cover_letter, task.id, job_id)
    return TaskCreated(task_id=task.id)


@router.post("/resume/base", response_model=TaskCreated, status_code=202)
def generate_base_resume(background_tasks: BackgroundTasks) -> TaskCreated:
    """Kick off background generation of an un-tailored base resume PDF."""
    task = task_store.create()
    background_tasks.add_task(_run_generate_base_resume, task.id)
    return TaskCreated(task_id=task.id)
