"""Configuration management for AI-SOC using Pydantic Settings v2.

Loads environment variables from .env with strict validation.
"""

from typing import Literal
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    # --- Execution Environment ---
    ENVIRONMENT: Literal["development", "staging", "production"] = "development"
    LOG_LEVEL: str = "INFO"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    PROJECT_NAME: str = "AI-SOC"
    VERSION: str = "1.0.0"

    # --- Database & Transactions (PostgreSQL 16) ---
    POSTGRES_USER: str = "soc_user"
    POSTGRES_PASSWORD: str = "soc_secure_password_123!"
    POSTGRES_DB: str = "aisoc"
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_URI: str = "postgresql+asyncpg://soc_user:soc_secure_password_123!@localhost:5432/aisoc"

    # --- SIEM & Telemetry Search (OpenSearch 2.12) ---
    OPENSEARCH_HOST: str = "localhost"
    OPENSEARCH_PORT: int = 9200
    OPENSEARCH_URL: str = "https://localhost:9200"
    OPENSEARCH_USER: str = "admin"
    OPENSEARCH_PASSWORD: str = "SecretAdminPass123!"
    OPENSEARCH_VERIFY_CERTS: bool = False

    # --- Asynchronous Event Bus & Caching (Redis 7.2) ---
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_STREAM_URL: str = "redis://localhost:6379/0"
    REDIS_STREAM_ALERTS: str = "stream:alerts"
    REDIS_STREAM_PLAYBOOKS: str = "stream:playbooks"
    REDIS_CONSUMER_GROUP_CORRELATOR: str = "cg-correlator"
    REDIS_CONSUMER_GROUP_WORKERS: str = "cg-workers"

    # --- Air-Gapped Local AI Inference (Ollama / vLLM) ---
    LLM_PROVIDER_URL: str = "http://localhost:11434"
    LLM_MODEL_NAME: str = "llama3.1:8b-instruct-q4_K_M"
    MAX_CONCURRENT_INVESTIGATIONS: int = 2
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    FAISS_INDEX_PATH: str = "./data/faiss_index"

    # --- Identity & Access Management (Keycloak) ---
    KEYCLOAK_SERVER_URL: str = "http://localhost:8080"
    KEYCLOAK_REALM: str = "ai-soc"
    KEYCLOAK_CLIENT_ID: str = "ai-soc-frontend"
    KEYCLOAK_CLIENT_SECRET: str = "ai-soc-client-secret-placeholder"
    KEYCLOAK_ADMIN: str = "admin"
    KEYCLOAK_ADMIN_PASSWORD: str = "admin_master_pass_123!"

    # --- Threat Intelligence (MISP) ---
    MISP_API_URL: str = "https://misp.local"
    MISP_API_KEY: str = "your_misp_api_key_here"
    MISP_VERIFY_SSL: bool = False

    # --- Automation & Safety Gates ---
    AUTO_APPROVE_MAX_TIER: Literal["LOW", "MEDIUM", "HIGH", "VERY_HIGH"] = "LOW"
    MAX_STEP_UP_MFA_AGE_MINUTES: int = 5

    # --- Risk Scoring Weights ---
    # R = w1(Threat Likelihood) + w2(Asset Criticality) + w3(Impact) + w4(Confidence)
    WEIGHT_LIKELIHOOD: float = Field(default=0.35, ge=0.0, le=1.0)
    WEIGHT_CRITICALITY: float = Field(default=0.30, ge=0.0, le=1.0)
    WEIGHT_IMPACT: float = Field(default=0.20, ge=0.0, le=1.0)
    WEIGHT_CONFIDENCE: float = Field(default=0.15, ge=0.0, le=1.0)


settings = Settings()
