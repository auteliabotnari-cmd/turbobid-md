import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "TURBOBID.MD"
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "turbobid-super-secret-key-change-in-production-2024")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    DATABASE_URL: str = os.environ.get("DATABASE_URL", "sqlite+aiosqlite:///./turbobid.db")
    ADMIN_EMAIL: str = os.environ.get("ADMIN_EMAIL", "admin@turbobid.md")
    ADMIN_PASSWORD: str = os.environ.get("ADMIN_PASSWORD", "TurboBid2024!")


settings = Settings()
