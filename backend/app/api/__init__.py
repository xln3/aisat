"""API 路由导出"""
from .satellites import router as satellites_router
from .events import router as events_router
from .sources import router as sources_router
from .positions import router as positions_router

__all__ = ["satellites_router", "events_router", "sources_router", "positions_router"]
