"""FastAPI 应用入口"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .api import satellites_router, events_router, sources_router, positions_router
from .api.websocket import router as websocket_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    # 启动时
    print("Starting Satellite Tracker API...")

    # 启动调度器（仅在非调试模式或明确启用时）
    if not settings.DEBUG:
        try:
            from ..scheduler import scheduler
            scheduler.start()
            print("Collection scheduler started")
        except Exception as e:
            print(f"Failed to start scheduler: {e}")

    yield

    # 关闭时
    print("Shutting down Satellite Tracker API...")

    # 停止调度器
    try:
        from ..scheduler import scheduler
        scheduler.stop()
    except Exception:
        pass


app = FastAPI(
    title="特种卫星追踪系统 API",
    description="提供卫星数据查询、事件管理、信源管理等功能",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册 REST API 路由
app.include_router(satellites_router, prefix="/api")
app.include_router(events_router, prefix="/api")
app.include_router(sources_router, prefix="/api")
app.include_router(positions_router, prefix="/api")

# 注册 WebSocket 路由
app.include_router(websocket_router)


@app.get("/")
async def root():
    """根路径"""
    return {
        "name": "特种卫星追踪系统 API",
        "version": "0.1.0",
        "docs": "/docs",
        "websocket": "/ws",
    }


@app.get("/health")
async def health_check():
    """健康检查"""
    return {"status": "ok"}


@app.post("/api/admin/trigger-collection")
async def trigger_collection(source: str = "all"):
    """手动触发数据采集（管理接口）"""
    try:
        from ..scheduler import scheduler
        await scheduler.run_manual_collection(source)
        return {"status": "ok", "message": f"Collection triggered for: {source}"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
