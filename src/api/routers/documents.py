"""Document generation router — resume and cover letter endpoints."""

from __future__ import annotations

import base64
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel

from src.api.dependencies import OUTPUT_PATH, build_resume_service, get_job_store
from src.api.task_store import task_store

router = APIRouter(tags=["documents"])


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

        dest = OUTPUT_PATH / folder / "resume_tailored.pdf"
        _write_pdf(pdf_b64, dest)

        # Persist path back to the DB
        job.resume_path = f"/files/{folder}/resume_tailored.pdf"
        store.save(job)

        task_store.update(
            task_id,
            status="done",
            result={"file_url": f"/files/{folder}/resume_tailored.pdf", "job": store.to_dict(job)},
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

        dest = OUTPUT_PATH / folder / "cover_letter_tailored.pdf"
        _write_pdf(pdf_b64, dest)

        # Persist path back to the DB
        job.cover_letter_path = f"/files/{folder}/cover_letter_tailored.pdf"
        store.save(job)

        task_store.update(
            task_id,
            status="done",
            result={"file_url": f"/files/{folder}/cover_letter_tailored.pdf", "job": store.to_dict(job)},
        )
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


def _run_generate_base_resume(task_id: str) -> None:
    """Background: generate an un-tailored base resume PDF."""
    task_store.update(task_id, status="running")
    try:
        service = build_resume_service()
        pdf_b64 = service.create_resume_pdf()

        dest = OUTPUT_PATH / "resume_base.pdf"
        _write_pdf(pdf_b64, dest)

        task_store.update(
            task_id,
            status="done",
            result={"file_url": "/files/resume_base.pdf"},
        )
    except Exception as exc:
        task_store.update(task_id, status="error", error=str(exc))


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/jobs/{job_id}/generate-resume", response_model=TaskCreated, status_code=202)
def generate_resume(job_id: str, background_tasks: BackgroundTasks) -> TaskCreated:
    """Kick off a background task to generate a tailored resume for *job_id*."""
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")

    task = task_store.create()
    background_tasks.add_task(_run_generate_resume, task.id, job_id)
    return TaskCreated(task_id=task.id)


@router.post("/jobs/{job_id}/generate-cover-letter", response_model=TaskCreated, status_code=202)
def generate_cover_letter(job_id: str, background_tasks: BackgroundTasks) -> TaskCreated:
    """Kick off a background task to generate a tailored cover letter for *job_id*."""
    store = get_job_store()
    job = store.find_by_job_id(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")

    task = task_store.create()
    background_tasks.add_task(_run_generate_cover_letter, task.id, job_id)
    return TaskCreated(task_id=task.id)


@router.post("/resume/base", response_model=TaskCreated, status_code=202)
def generate_base_resume(background_tasks: BackgroundTasks) -> TaskCreated:
    """Kick off background generation of an un-tailored base resume PDF."""
    task = task_store.create()
    background_tasks.add_task(_run_generate_base_resume, task.id)
    return TaskCreated(task_id=task.id)
