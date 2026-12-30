"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the API.

    Secrets and deployment-specific values belong in an environment file, never
    in source code. The application runtime requires PostgreSQL; SQLite is only
    permitted for isolated tests and the existing local database is untouched.
    """

    app_name: str = "IELTS-Coach API"
    app_env: str = "development"
    api_version: str = "0.4.0"
    frontend_url: str = "http://localhost:5173"
    database_url: str = ""
    migration_database_url: str = ""
    database_pool_size: int = Field(default=2, ge=1, le=10)
    database_max_overflow: int = Field(default=0, ge=0, le=10)
    database_pool_timeout_seconds: int = Field(default=30, ge=5, le=120)
    database_pool_recycle_seconds: int = Field(default=300, ge=60, le=3_600)
    secret_key: str = "local-development-only-change-me"
    access_token_expire_minutes: int = 60
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen3:4b"
    ollama_think: bool = False
    ollama_num_predict: int = Field(default=512, ge=128, le=4_096)
    groq_enabled: bool = False
    groq_api_key: str = ""
    groq_llm_model: str = "openai/gpt-oss-20b"
    groq_whisper_model: str = "whisper-large-v3-turbo"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_request_timeout_seconds: int = Field(default=45, ge=5, le=120)
    groq_daily_user_request_limit: int = Field(default=100, ge=0, le=10_000)
    groq_daily_global_request_limit: int = Field(default=1_000, ge=0, le=100_000)
    groq_daily_user_audio_seconds_limit: int = Field(default=1_800, ge=0, le=86_400)
    ai_request_timeout_seconds: int = Field(default=45, ge=5, le=120)
    ai_max_response_chars: int = Field(default=12_000, ge=1_000, le=100_000)
    chroma_persist_directory: str = "storage/chroma"
    rag_collection_name: str = "ielts_knowledge"
    rag_embedding_dimension: int = 384
    whisper_model_path: str = ""
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    speech_max_concurrency: int = Field(default=1, ge=1, le=4)
    speech_queue_timeout_seconds: int = Field(default=30, ge=1, le=120)
    piper_executable: str = "piper"
    piper_model_path: str = ""
    speech_recording_directory: str = "storage/speaking_recordings"
    library_storage_directory: str = "storage/library"
    library_max_upload_bytes: int = Field(default=25_000_000, ge=1_000_000, le=250_000_000)
    library_user_quota_bytes: int = Field(default=100_000_000, ge=1_000_000, le=1_000_000_000)
    mfa_executable: str = "mfa"
    mfa_conda_executable: str = ""
    mfa_environment_path: str = ""
    mfa_dictionary_path: str = ""
    mfa_acoustic_model_path: str = ""
    mfa_dictionary_name: str = "english_us_arpa"
    mfa_acoustic_model_name: str = "english_us_arpa"
    mfa_timeout_seconds: int = 180
    mfa_request_timeout_seconds: int = 20
    mfa_max_concurrency: int = Field(default=1, ge=1, le=2)
    mfa_root_directory: str = "storage/mfa_runtime"
    alignment_job_max_pending: int = Field(default=8, ge=1, le=32)
    alignment_job_ttl_seconds: int = Field(default=900, ge=60, le=86_400)
    wav2vec2_python: str = ""
    wav2vec2_model_path: str = ""
    wav2vec2_revision: str = ""
    wav2vec2_layer: int = Field(default=6, ge=0, le=12)
    wav2vec2_timeout_seconds: int = Field(default=120, ge=10, le=300)
    pronunciation_model_directory: str = "storage/models/phase09_pronunciation_v3"
    pronunciation_model_file: str = "pronunciation_model.joblib"
    ml_dataset_path: str = ""
    ml_artifact_directory: str = "storage/ml_artifacts"
    ml_min_training_rows: int = Field(default=20, ge=5)
    ml_test_size: float = Field(default=0.2, gt=0.0, lt=1.0)
    ml_random_state: int = 42

    model_config = SettingsConfigDict(
        env_file=("backend/.env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        """Return the configured frontend origin plus the Vite loopback alias."""

        origins = {self.frontend_url.rstrip("/")}
        if self.app_env.lower() not in {"production", "prod"}:
            origins.update({"http://localhost:5173", "http://127.0.0.1:5173"})
        return sorted(origin for origin in origins if origin)

    def validate_production(self) -> None:
        """Reject unsafe development defaults when production is explicitly enabled."""

        if self.app_env.lower() not in {"production", "prod"}:
            return
        if self.secret_key == "local-development-only-change-me":
            raise ValueError("SECRET_KEY must be replaced before production startup")
        if self.frontend_url.rstrip("/") in {"http://localhost:5173", "http://127.0.0.1:5173"}:
            raise ValueError("FRONTEND_URL must use the deployed frontend origin in production")
        if self.database_url.startswith("sqlite"):
            raise ValueError("DATABASE_URL must point to PostgreSQL in production")


@lru_cache
def get_settings() -> Settings:
    """Create one settings object per process."""

    return Settings()
