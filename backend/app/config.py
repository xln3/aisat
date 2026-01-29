"""应用配置管理"""
from functools import lru_cache
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    """应用配置，从环境变量加载"""

    # 数据库
    DATABASE_URL: str = "postgresql://satellite:satellite_secret@localhost:5432/satellite_tracker"

    # Gemini via aihubmix
    AIHUBMIX_API_KEY: str = ""

    # N2YO（可选）
    N2YO_API_KEY: str = ""

    # Space-Track（可选）
    SPACETRACK_USER: str = ""
    SPACETRACK_PASSWORD: str = ""

    # 代理配置
    HTTP_PROXY: Optional[str] = None
    HTTPS_PROXY: Optional[str] = None

    # 应用配置
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # WebSocket 配置
    WS_POSITION_UPDATE_INTERVAL: float = 1.0  # 秒

    # TLE 更新配置
    TLE_UPDATE_INTERVAL_HOURS: int = 2

    # 采集配置
    GEMINI_SEARCH_INTERVAL_HOURS: int = 6
    BROWSER_SCRAPE_INTERVAL_HOURS: int = 12
    API_SYNC_INTERVAL_HOURS: int = 2

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    """获取缓存的配置实例"""
    return Settings()
