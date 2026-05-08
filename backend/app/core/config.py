"""
Core configuration for the FastAPI application.
Loads environment variables and provides app-wide settings.
"""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # App metadata
    APP_NAME: str = "Logistic VRP Backend"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"
    
    # Database
    DATABASE_URL: str
    
    # Depot defaults (for single depot mode)
    DEPOT_LAT: float
    DEPOT_LON: float
    
    # CORS
    FRONTEND_URL: str = "http://localhost:3000"
    
    # Logging
    LOG_LEVEL: str = "INFO"
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()

# Hardcoded Neshan TSP API key - backend only, never exposed to frontend.
NESHAN_TSP_API_KEY: str = "web.7ccdbef96151462fa27a33adb5b81149"
