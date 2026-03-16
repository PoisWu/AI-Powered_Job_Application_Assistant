"""FastAPI application entry point.

Run with:
    uvicorn src.api.main:app --reload --port 8000
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from src.api.routers import documents, jobs, tasks

OUTPUT_PATH = Path("data_folder/output")
OUTPUT_PATH.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Jobs Applier AI Agent — API", version="0.1.0")

# ---------------------------------------------------------------------------
# CORS — allow the Vite dev server
# ---------------------------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Static file serving — generated PDFs
# ---------------------------------------------------------------------------

app.mount("/files", StaticFiles(directory=str(OUTPUT_PATH)), name="files")

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(jobs.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
app.include_router(documents.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}
