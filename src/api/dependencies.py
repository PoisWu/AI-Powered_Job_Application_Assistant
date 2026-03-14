"""Singleton application services used across FastAPI routers.

All heavyweight objects (AppConfig, LLMProvider, JobStore, StyleManager) are
instantiated once and reused across requests.  Selenium-based services
(JobService with a driver, ResumeService) are created fresh per background
task because each Selenium session is single-use.
"""

from __future__ import annotations

from pathlib import Path

from src.app_config import AppConfig
from src.libs.job_fetch_pipeline.job_service import JobService
from src.libs.job_fetch_pipeline.job_store import JobStore
from src.libs.llm import LLMProvider
from src.libs.llm.llm_config import LLMConfig
from src.libs.resume_and_cover_builder import ResumeGenerator, ResumeService, StyleManager

OUTPUT_PATH = Path("data_folder/output")

# ---------------------------------------------------------------------------
# Singletons (lazily initialised on first use)
# ---------------------------------------------------------------------------

_app_config: AppConfig | None = None
_llm_provider: LLMProvider | None = None
_job_store: JobStore | None = None
_style_manager: StyleManager | None = None


def get_app_config() -> AppConfig:
    global _app_config
    if _app_config is None:
        _app_config = AppConfig.from_data_folder(Path("data_folder"))
    return _app_config


def get_llm_provider() -> LLMProvider:
    global _llm_provider
    if _llm_provider is None:
        cfg = get_app_config()
        _llm_provider = LLMProvider(LLMConfig(API_KEY=cfg.secrets.llm_api_key, LOG_OUTPUT_FILE_PATH=OUTPUT_PATH))
    return _llm_provider


def get_job_store() -> JobStore:
    global _job_store
    if _job_store is None:
        _job_store = JobStore(
            db_path=OUTPUT_PATH / "jobs.db",
            assets_dir=OUTPUT_PATH / "jobs_assets",
        )
    return _job_store


def get_style_manager() -> StyleManager:
    """Return a ``StyleManager`` with the default style pre-selected."""
    global _style_manager
    if _style_manager is None:
        _style_manager = StyleManager()
        styles = _style_manager.get_styles()
        default = "Cheng-Yen Pro"
        if default in styles:
            _style_manager.set_selected_style(default)
        elif styles:
            _style_manager.set_selected_style(next(iter(styles)))
    return _style_manager


# ---------------------------------------------------------------------------
# Per-task factories (fresh Selenium driver each time)
# ---------------------------------------------------------------------------


def build_job_service_with_driver() -> JobService:
    """Create a ``JobService`` wired up with a fresh Selenium browser."""
    from src.utils.chrome_utils import init_browser

    job_service = JobService(llm_provider=get_llm_provider(), output_path=OUTPUT_PATH)
    job_service.set_driver(init_browser())
    return job_service


def build_job_service_no_driver() -> JobService:
    """Create a ``JobService`` without a Selenium driver (file / text input)."""
    return JobService(llm_provider=get_llm_provider(), output_path=OUTPUT_PATH)


def build_resume_service() -> ResumeService:
    """Create a ``ResumeService`` wired up with a fresh Selenium browser."""
    from src.utils.chrome_utils import init_browser

    resume_generator = ResumeGenerator(llm_provider=get_llm_provider())
    resume_service = ResumeService(
        style_manager=get_style_manager(),
        resume_generator=resume_generator,
        resume_object=get_app_config().resume_object,
        output_path=OUTPUT_PATH,
    )
    resume_service.set_driver(init_browser())
    return resume_service
