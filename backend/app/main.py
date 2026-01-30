"""FastAPI 应用入口"""
from contextlib import asynccontextmanager
from datetime import datetime
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .api import satellites_router, events_router, sources_router, positions_router, education_router, space_weather_router, simulation_router
from .api.websocket import router as websocket_router

settings = get_settings()

# 全局调度器引用
_scheduler = None
_scheduler_started_at = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    global _scheduler, _scheduler_started_at

    # 启动时
    print("Starting Satellite Tracker API...")

    # 初始化教育系统数据
    try:
        from .init_education import init_education_tables, init_default_data
        await init_education_tables(drop_existing=False)
        await init_default_data()
        print("Education system initialized")
    except Exception as e:
        print(f"Failed to initialize education system: {e}")

    # 填充科普文章
    try:
        from .seed_education_content import seed_articles
        await seed_articles()
        print("Education articles seeded")
    except Exception as e:
        print(f"Failed to seed education articles: {e}")

    # 启动调度器
    try:
        from scheduler import scheduler
        _scheduler = scheduler
        scheduler.start()
        _scheduler_started_at = datetime.utcnow()
        print("Collection scheduler started")
    except Exception as e:
        print(f"Failed to start scheduler: {e}")

    yield

    # 关闭时
    print("Shutting down Satellite Tracker API...")

    # 停止调度器
    if _scheduler:
        try:
            _scheduler.stop()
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
app.include_router(education_router, prefix="/api")
app.include_router(space_weather_router, prefix="/api")
app.include_router(simulation_router, prefix="/api")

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


@app.get("/api/admin/scheduler-status")
async def get_scheduler_status():
    """获取调度器状态"""
    if not _scheduler:
        return {
            "status": "not_initialized",
            "running": False,
            "jobs": [],
        }

    try:
        jobs = []
        for job in _scheduler.scheduler.get_jobs():
            jobs.append({
                "id": job.id,
                "name": job.name,
                "next_run": job.next_run_time.isoformat() if job.next_run_time else None,
                "trigger": str(job.trigger),
            })

        return {
            "status": "running" if _scheduler.scheduler.running else "stopped",
            "running": _scheduler.scheduler.running,
            "started_at": _scheduler_started_at.isoformat() if _scheduler_started_at else None,
            "jobs": jobs,
        }
    except Exception as e:
        return {
            "status": "error",
            "running": False,
            "error": str(e),
            "jobs": [],
        }


@app.post("/api/admin/trigger-collection")
async def trigger_collection(
    source: str = Query("all", description="采集源: all, tle, gemini, api")
):
    """手动触发数据采集（管理接口）"""
    if not _scheduler:
        return {"status": "error", "message": "Scheduler not initialized"}

    try:
        await _scheduler.run_manual_collection(source)
        return {
            "status": "ok",
            "message": f"Collection triggered for: {source}",
            "timestamp": datetime.utcnow().isoformat(),
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/api/admin/init-ai-satellites")
async def init_ai_satellites():
    """初始化已知AI卫星种子数据，标记数据库中的特种卫星"""
    from .database import AsyncSessionLocal
    from agents.channels.gemini_search import GeminiSearchChannel
    from agents.pipeline import DataPipeline

    async with AsyncSessionLocal() as db:
        try:
            channel = GeminiSearchChannel()
            known_sats = channel.get_known_ai_satellites()

            pipeline = DataPipeline(db)
            updated = await pipeline.process_known_ai_satellites(known_sats)

            return {
                "status": "ok",
                "message": f"Initialized {updated} AI satellites from {len(known_sats)} known entries",
                "updated_count": updated,
                "total_known": len(known_sats),
            }
        except Exception as e:
            return {"status": "error", "message": str(e)}
