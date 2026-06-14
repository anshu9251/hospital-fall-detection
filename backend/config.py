from typing import List, Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    MONGODB_URL: Optional[str] = None
    DB_NAME: str = "fall_detection"
    SENDGRID_API_KEY: Optional[str] = None
    ALERT_EMAIL: str = "admin@example.com"
    VIDEO_PATH: str = "assets/demo_fall.mp4"
    VIDEO_PATH_CAM01: str = "assets/demo_fall.mp4"
    VIDEO_PATH_CAM02: str = "assets/demo_fall.mp4"
    VIDEO_PATH_CAM03: str = "assets/demo_fall.mp4"
    ROOM_LABEL: str = "ICU Ward 3"
    CAMERA_ID: str = "cam_01"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        if not self.CORS_ORIGINS:
            return []
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
