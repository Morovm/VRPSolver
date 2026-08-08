"""
Core configuration for the FastAPI application.
Loads environment variables and provides app-wide settings.
"""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "Logistic VRP Backend"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"

    DATABASE_URL: str

    # Single depot (origin) — no depots table; used by optimization distance matrix
    DEPOT_LAT: float
    DEPOT_LON: float
    DEPOT_NAME: str = "Default Depot"

    FRONTEND_URL: str = "http://localhost:3000"
    LOG_LEVEL: str = "INFO"

    # Neshan API keys — backend-only, must come from environment (.env).
    # Empty default means "not configured"; the optimization service refuses
    # to run without them rather than falling back to approximations.
    NESHAN_DISTANCE_MATRIX_KEY: str = ""
    NESHAN_TSP_KEY: str = ""

    # Optimization tunables
    OPTIMIZATION_TIME_LIMIT_SEC: int = 10       # OR-Tools search budget
    SERVICE_TIME_MIN: int = 10                  # per-stop handover time (minutes)
    WORK_START_HOUR: int = 8                    # fleet working hours 08:00–16:00
    WORK_END_HOUR: int = 16

    # Tehran traffic-restricted zone (طرح ترافیک) boundary as a JSON array of
    # [lat, lon] pairs. Empty string = use the built-in default polygon
    # (see app/services/traffic_zone.py).
    TRAFFIC_ZONE_POLYGON: str = ""

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
