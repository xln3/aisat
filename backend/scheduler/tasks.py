"""定时任务调度"""
import asyncio
from datetime import datetime
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger

from ..app.database import AsyncSessionLocal
from ..app.services.tle_fetcher import tle_fetcher
from ..agents.channels.gemini_search import GeminiSearchChannel
from ..agents.channels.satellite_apis import SatelliteAPIChannel
from ..agents.pipeline import DataPipeline
from ..app.config import get_settings

settings = get_settings()


class CollectionScheduler:
    """采集任务调度器"""

    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self.gemini = GeminiSearchChannel()
        self.api_channel = SatelliteAPIChannel()

    def start(self):
        """启动调度器"""
        # TLE 数据更新 - 每2小时
        self.scheduler.add_job(
            self._update_tle,
            IntervalTrigger(hours=settings.TLE_UPDATE_INTERVAL_HOURS),
            id='tle_update',
            name='TLE Data Update',
            replace_existing=True,
        )

        # Gemini 搜索采集 - 每6小时
        self.scheduler.add_job(
            self._run_gemini_collection,
            IntervalTrigger(hours=settings.GEMINI_SEARCH_INTERVAL_HOURS),
            id='gemini_search',
            name='Gemini Search Collection',
            replace_existing=True,
        )

        # API 数据同步 - 每2小时
        self.scheduler.add_job(
            self._run_api_collection,
            IntervalTrigger(hours=settings.API_SYNC_INTERVAL_HOURS),
            id='api_sync',
            name='API Data Sync',
            replace_existing=True,
        )

        # 数据清理 - 每天凌晨3点
        self.scheduler.add_job(
            self._cleanup_old_data,
            CronTrigger(hour=3, minute=0),
            id='daily_cleanup',
            name='Daily Data Cleanup',
            replace_existing=True,
        )

        self.scheduler.start()
        print("Collection scheduler started")

    def stop(self):
        """停止调度器"""
        self.scheduler.shutdown()
        print("Collection scheduler stopped")

    async def _update_tle(self):
        """更新 TLE 数据"""
        print(f"[{datetime.utcnow()}] Starting TLE update...")

        async with AsyncSessionLocal() as db:
            try:
                # 获取活跃卫星的 TLE
                satellites = await tle_fetcher.fetch_all_active()
                print(f"Fetched {len(satellites)} satellites from CelesTrak")

                # 更新数据库
                stats = await tle_fetcher.update_database(db, satellites)
                print(f"TLE update complete: {stats}")

            except Exception as e:
                print(f"TLE update error: {e}")

    async def _run_gemini_collection(self):
        """运行 Gemini 搜索采集"""
        print(f"[{datetime.utcnow()}] Starting Gemini search collection...")

        if not settings.AIHUBMIX_API_KEY:
            print("AIHUBMIX_API_KEY not configured, skipping Gemini collection")
            return

        async with AsyncSessionLocal() as db:
            try:
                # 搜索特种卫星动态
                results = await self.gemini.search_special_satellites()
                print(f"Gemini search returned {len(results)} items")

                # 处理并入库
                pipeline = DataPipeline(db)
                processed = await pipeline.process(results, "gemini_search")
                print(f"Processed {len(processed)} new items")

            except Exception as e:
                print(f"Gemini collection error: {e}")

    async def _run_api_collection(self):
        """运行 API 数据采集"""
        print(f"[{datetime.utcnow()}] Starting API data collection...")

        async with AsyncSessionLocal() as db:
            pipeline = DataPipeline(db)

            try:
                # 1. Spaceflight News
                news = await self.api_channel.fetch_spaceflight_news(
                    search="satellite AI OR satellite computing",
                    limit=30
                )
                special_news = self.api_channel.filter_special_news(news)
                print(f"Spaceflight News: {len(special_news)} special items")

                if special_news:
                    await pipeline.process(special_news, "satellite_api")

                # 2. arXiv 论文
                papers = await self.api_channel.fetch_arxiv_papers(
                    query="satellite artificial intelligence",
                    max_results=10
                )
                print(f"arXiv: {len(papers)} papers")

                if papers:
                    await pipeline.process(papers, "satellite_api")

            except Exception as e:
                print(f"API collection error: {e}")

    async def _cleanup_old_data(self):
        """清理过期数据"""
        print(f"[{datetime.utcnow()}] Starting daily cleanup...")

        async with AsyncSessionLocal() as db:
            try:
                # 这里可以添加数据清理逻辑
                # 例如：删除一年前的已驳回事件
                # await db.execute(
                #     delete(SatelliteEvent)
                #     .where(SatelliteEvent.review_status == 'rejected')
                #     .where(SatelliteEvent.created_at < datetime.utcnow() - timedelta(days=365))
                # )
                # await db.commit()

                print("Cleanup complete")

            except Exception as e:
                print(f"Cleanup error: {e}")

    async def run_manual_collection(self, source: str = "all"):
        """手动触发采集（用于测试或管理界面）"""
        if source in ["all", "tle"]:
            await self._update_tle()

        if source in ["all", "gemini"]:
            await self._run_gemini_collection()

        if source in ["all", "api"]:
            await self._run_api_collection()


# 全局调度器实例
scheduler = CollectionScheduler()
