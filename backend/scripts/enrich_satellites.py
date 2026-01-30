"""卫星数据补充脚本

从 Space-Track.org 和 SatNOGS 获取详细的卫星信息,补充数据库中的缺失字段。
包括:卫星类型、重量、载荷、国家、发射时间、所属公司、火箭等。

遵守 API 速率限制:
- Space-Track.org: 每分钟 <30 次,每小时 <300 次请求
- SatNOGS: 无严格限制,但应保持合理频率

使用方法:
    python enrich_satellites.py [--batch-size 500] [--resume]
"""
import asyncio
import sys
import json
import time
from pathlib import Path
from datetime import datetime, date
from typing import List, Dict, Optional, Set
import argparse

# 添加项目路径
sys.path.insert(0, '/app')

from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession
from spacetrack import SpaceTrackClient
import aiohttp

from app.database import AsyncSessionLocal
from app.models import Satellite
from app.config import get_settings

settings = get_settings()

# 数据缓存路径
DATA_DIR = Path(__file__).parent.parent / "data"
SATCAT_CACHE = DATA_DIR / "satcat_cache.json"
SATNOGS_CACHE = DATA_DIR / "satnogs_cache.json"
PROGRESS_FILE = DATA_DIR / "enrich_progress.json"


class SatelliteEnricher:
    """卫星数据补充器"""

    def __init__(self, batch_size: int = 500):
        self.batch_size = batch_size
        self.st_client = None
        self.progress = self._load_progress()
        self.stats = {
            "total": 0,
            "processed": 0,
            "updated": 0,
            "skipped": 0,
            "errors": 0,
        }

    def _load_progress(self) -> Dict:
        """加载进度文件"""
        if PROGRESS_FILE.exists():
            with open(PROGRESS_FILE, 'r') as f:
                return json.load(f)
        return {
            "processed_norad_ids": [],
            "last_batch": 0,
            "satcat_fetched": False,
            "satnogs_fetched": False,
            "last_update": None,
        }

    def _save_progress(self):
        """保存进度"""
        self.progress["last_update"] = datetime.now().isoformat()
        with open(PROGRESS_FILE, 'w') as f:
            json.dump(self.progress, f, indent=2)

    async def fetch_all_satellites_from_db(self, db: AsyncSession) -> List[Dict]:
        """从数据库获取所有卫星的基础信息"""
        print("正在从数据库读取卫星列表...")
        result = await db.execute(
            select(Satellite.norad_id, Satellite.name, Satellite.extra_data)
            .where(Satellite.status == 'active')
            .order_by(Satellite.norad_id)
        )
        satellites = []
        for row in result:
            satellites.append({
                "norad_id": row.norad_id,
                "name": row.name,
                "extra_data": row.extra_data or {}
            })
        print(f"共找到 {len(satellites)} 颗活跃卫星")
        self.stats["total"] = len(satellites)
        return satellites

    async def fetch_satcat_data(self, norad_ids: List[int]) -> Dict[int, Dict]:
        """从 Space-Track.org 批量获取 SATCAT 数据

        注意: Space-Track.org 有严格的速率限制
        - 每分钟 <30 次请求
        - 每小时 <300 次请求
        """
        # 检查缓存
        if SATCAT_CACHE.exists() and not self._should_refresh_satcat():
            print("使用缓存的 SATCAT 数据...")
            with open(SATCAT_CACHE, 'r') as f:
                return json.load(f)

        print("\n开始从 Space-Track.org 获取 SATCAT 数据...")
        print(f"账号: {settings.SPACETRACK_USER}")

        if not settings.SPACETRACK_USER or not settings.SPACETRACK_PASSWORD:
            print("警告: Space-Track 账号未配置,跳过 SATCAT 数据获取")
            return {}

        satcat_data = {}

        # 分批查询 (每批 500 个,避免 URL 过长)
        batches = [norad_ids[i:i + 500] for i in range(0, len(norad_ids), 500)]
        total_batches = len(batches)

        try:
            # 初始化 Space-Track 客户端 (同步)
            st = SpaceTrackClient(
                identity=settings.SPACETRACK_USER,
                password=settings.SPACETRACK_PASSWORD
            )

            for batch_idx, batch_ids in enumerate(batches, 1):
                print(f"\n处理批次 {batch_idx}/{total_batches} ({len(batch_ids)} 颗卫星)...")

                try:
                    # spacetrack 库是同步的,需要在 executor 中运行
                    loop = asyncio.get_event_loop()
                    result = await loop.run_in_executor(
                        None,
                        lambda: st.satcat(
                            norad_cat_id=batch_ids,
                            current='Y',  # 只要当前在轨的
                            orderby='norad_cat_id',
                            format='json'
                        )
                    )

                    # 解析结果
                    data = json.loads(result)
                    for item in data:
                        norad_id = int(item.get('NORAD_CAT_ID', 0))
                        if norad_id:
                            satcat_data[norad_id] = self._parse_satcat_item(item)

                    print(f"  批次 {batch_idx} 完成,获取 {len(data)} 条记录")

                    # 短暂延迟,遵守速率限制 (spacetrack 库会自动处理,但额外延迟更保险)
                    await asyncio.sleep(2)

                except Exception as e:
                    print(f"  批次 {batch_idx} 失败: {e}")
                    self.stats["errors"] += len(batch_ids)
                    continue

        except Exception as e:
            print(f"Space-Track 连接失败: {e}")
            return {}

        # 保存缓存
        print(f"\n共获取 {len(satcat_data)} 条 SATCAT 数据,保存到缓存...")
        with open(SATCAT_CACHE, 'w') as f:
            json.dump(satcat_data, f, indent=2)

        self.progress["satcat_fetched"] = True
        self._save_progress()

        return satcat_data

    def _parse_satcat_item(self, item: Dict) -> Dict:
        """解析单条 SATCAT 数据"""
        return {
            "object_type": item.get("OBJECT_TYPE"),  # PAYLOAD, ROCKET BODY, DEBRIS
            "object_name": item.get("OBJECT_NAME"),
            "country": item.get("COUNTRY"),
            "launch_date": item.get("LAUNCH"),
            "launch_site": item.get("SITE"),
            "decay_date": item.get("DECAY"),
            "period": item.get("PERIOD"),
            "inclination": item.get("INCLINATION"),
            "apogee": item.get("APOGEE"),
            "perigee": item.get("PERIGEE"),
            "rcs_size": item.get("RCS_SIZE"),  # 雷达截面大小
            "launch_year": item.get("LAUNCH_YEAR"),
            "launch_num": item.get("LAUNCH_NUM"),
            "launch_piece": item.get("LAUNCH_PIECE"),
            "current": item.get("CURRENT"),
            "object_id": item.get("OBJECT_ID"),  # 国际代号
        }

    def _should_refresh_satcat(self) -> bool:
        """判断是否需要刷新 SATCAT 缓存 (7天过期)"""
        if not SATCAT_CACHE.exists():
            return True

        mtime = SATCAT_CACHE.stat().st_mtime
        days_old = (time.time() - mtime) / 86400
        return days_old > 7

    async def fetch_satnogs_data(self, norad_ids: List[int]) -> Dict[int, Dict]:
        """从 SatNOGS 批量获取卫星元数据

        SatNOGS API 是免费的,无需 API Key,但应保持合理的请求频率
        """
        # 检查缓存
        if SATNOGS_CACHE.exists() and not self._should_refresh_satnogs():
            print("使用缓存的 SatNOGS 数据...")
            with open(SATNOGS_CACHE, 'r') as f:
                cache = json.load(f)
                # 转换 key 为 int
                return {int(k): v for k, v in cache.items()}

        print("\n开始从 SatNOGS 获取卫星元数据...")
        satnogs_data = {}

        # SatNOGS API 不支持批量查询,需要逐个查询
        # 但我们可以先获取全部卫星列表,然后筛选
        async with aiohttp.ClientSession() as session:
            try:
                url = "https://db.satnogs.org/api/satellites/"
                params = {"format": "json", "status": "alive"}

                print("正在下载 SatNOGS 卫星列表...")
                async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=120)) as resp:
                    if resp.status == 200:
                        all_sats = await resp.json()
                        print(f"  获取 {len(all_sats)} 颗卫星数据")

                        # 转换为字典,按 norad_id 索引
                        for sat in all_sats:
                            norad_id = sat.get("norad_cat_id")
                            if norad_id and norad_id in norad_ids:
                                satnogs_data[norad_id] = self._parse_satnogs_item(sat)

                        print(f"  匹配 {len(satnogs_data)} 颗卫星")
                    else:
                        print(f"  SatNOGS API 错误: {resp.status}")
            except Exception as e:
                print(f"SatNOGS 获取失败: {e}")
                return {}

        # 保存缓存
        print(f"保存 SatNOGS 缓存...")
        with open(SATNOGS_CACHE, 'w') as f:
            json.dump(satnogs_data, f, indent=2)

        self.progress["satnogs_fetched"] = True
        self._save_progress()

        return satnogs_data

    def _parse_satnogs_item(self, item: Dict) -> Dict:
        """解析单条 SatNOGS 数据"""
        return {
            "name": item.get("name"),
            "names": item.get("names"),  # 备用名称
            "image": item.get("image"),
            "countries": item.get("countries"),
            "operator": item.get("operator"),
            "launched": item.get("launched"),
            "deployed": item.get("deployed"),
            "decayed": item.get("decayed"),
            "status": item.get("status"),
            "description": item.get("description"),
            # 传输器信息
            "transmitters": item.get("transmitters", []),
        }

    def _should_refresh_satnogs(self) -> bool:
        """判断是否需要刷新 SatNOGS 缓存 (7天过期)"""
        if not SATNOGS_CACHE.exists():
            return True

        mtime = SATNOGS_CACHE.stat().st_mtime
        days_old = (time.time() - mtime) / 86400
        return days_old > 7

    def _merge_satellite_data(
        self,
        sat: Dict,
        satcat: Optional[Dict],
        satnogs: Optional[Dict]
    ) -> Dict:
        """合并来自不同数据源的卫星信息"""
        norad_id = sat["norad_id"]
        extra_data = sat.get("extra_data", {})

        # 从 SATCAT 补充数据
        if satcat:
            extra_data["object_type"] = satcat.get("object_type")
            extra_data["rcs_size"] = satcat.get("rcs_size")
            extra_data["launch_site"] = satcat.get("launch_site")
            extra_data["launch_year"] = satcat.get("launch_year")
            extra_data["launch_num"] = satcat.get("launch_num")
            extra_data["apogee_km"] = satcat.get("apogee")
            extra_data["perigee_km"] = satcat.get("perigee")
            extra_data["period_minutes"] = satcat.get("period")

        # 从 SatNOGS 补充数据
        if satnogs:
            extra_data["alternative_names"] = satnogs.get("names")
            extra_data["image_url"] = satnogs.get("image")
            extra_data["description"] = satnogs.get("description")
            extra_data["deployed_date"] = satnogs.get("deployed")

            # 传输器信息可以用来推断卫星类型和任务
            transmitters = satnogs.get("transmitters", [])
            if transmitters:
                extra_data["transmitter_count"] = len(transmitters)
                extra_data["frequencies"] = [t.get("frequency") for t in transmitters[:5]]  # 前5个

        # 确定卫星类型 (satellite_type)
        satellite_type = None
        if satcat:
            obj_type = satcat.get("object_type", "").upper()
            if obj_type == "PAYLOAD":
                # 根据名称和轨道参数推断类型
                name_lower = sat["name"].lower()
                if "starlink" in name_lower or "oneweb" in name_lower:
                    satellite_type = "communication"
                elif any(kw in name_lower for kw in ["goes", "noaa", "fengyun", "metop"]):
                    satellite_type = "weather"
                elif any(kw in name_lower for kw in ["gps", "glonass", "galileo", "beidou"]):
                    satellite_type = "navigation"
                elif any(kw in name_lower for kw in ["planet", "dove", "landsat", "sentinel"]):
                    satellite_type = "earth_observation"
                elif "iss" in name_lower or "station" in name_lower:
                    satellite_type = "space_station"
                else:
                    satellite_type = "payload"
            elif obj_type == "ROCKET BODY":
                satellite_type = "rocket_body"
            elif obj_type == "DEBRIS":
                satellite_type = "debris"

        # 提取国家和运营商
        country_code = None
        operator = None

        if satcat:
            country_code = satcat.get("country")

        if satnogs:
            # SatNOGS 的 operator 字段通常更详细
            operator = satnogs.get("operator")
            if not country_code and satnogs.get("countries"):
                countries = satnogs.get("countries", "").split(",")
                if countries:
                    country_code = countries[0].strip()

        # 发射日期
        launch_date = None
        if satcat and satcat.get("launch_date"):
            try:
                launch_date = datetime.strptime(satcat["launch_date"], "%Y-%m-%d").date()
            except:
                pass

        if not launch_date and satnogs and satnogs.get("launched"):
            try:
                launch_date = datetime.fromisoformat(satnogs["launched"].replace("Z", "+00:00")).date()
            except:
                pass

        return {
            "satellite_type": satellite_type,
            "country_code": country_code,
            "operator": operator,
            "launch_date": launch_date,
            "extra_data": extra_data,
        }

    async def update_satellite_in_db(
        self,
        db: AsyncSession,
        norad_id: int,
        updates: Dict
    ):
        """更新单颗卫星的数据库记录"""
        result = await db.execute(
            select(Satellite).where(Satellite.norad_id == norad_id)
        )
        sat = result.scalar_one_or_none()

        if not sat:
            print(f"  警告: 卫星 {norad_id} 不存在于数据库")
            return False

        # 只更新非空字段
        updated = False
        if updates.get("satellite_type") and not sat.satellite_type:
            sat.satellite_type = updates["satellite_type"]
            updated = True

        if updates.get("country_code") and not sat.country_code:
            sat.country_code = updates["country_code"]
            updated = True

        if updates.get("operator") and not sat.operator:
            sat.operator = updates["operator"]
            updated = True

        if updates.get("launch_date") and not sat.launch_date:
            sat.launch_date = updates["launch_date"]
            updated = True

        # extra_data 总是更新 (合并)
        if updates.get("extra_data"):
            current_extra = sat.extra_data or {}
            current_extra.update(updates["extra_data"])
            sat.extra_data = current_extra
            updated = True

        return updated

    async def run(self, resume: bool = False, force: bool = False):
        """执行数据补充流程"""
        print("=" * 60)
        print("卫星数据补充脚本")
        print("=" * 60)

        if not resume and not force:
            confirm = input("\n这将从 API 获取大量数据并更新数据库。继续? (y/N): ")
            if confirm.lower() != 'y':
                print("已取消")
                return

        # 1. 从数据库获取卫星列表
        async with AsyncSessionLocal() as db:
            satellites = await self.fetch_all_satellites_from_db(db)

        norad_ids = [s["norad_id"] for s in satellites]

        # 2. 获取 SATCAT 数据
        satcat_data = await self.fetch_satcat_data(norad_ids)
        print(f"\nSATCAT 数据: {len(satcat_data)} 条")

        # 3. 获取 SatNOGS 数据
        satnogs_data = await self.fetch_satnogs_data(norad_ids)
        print(f"SatNOGS 数据: {len(satnogs_data)} 条")

        # 4. 合并数据并更新数据库
        print("\n开始更新数据库...")
        async with AsyncSessionLocal() as db:
            for idx, sat in enumerate(satellites, 1):
                norad_id = sat["norad_id"]

                # 跳过已处理的
                if resume and norad_id in self.progress["processed_norad_ids"]:
                    continue

                # 合并数据
                satcat = satcat_data.get(norad_id)
                satnogs = satnogs_data.get(norad_id)
                updates = self._merge_satellite_data(sat, satcat, satnogs)

                # 更新数据库
                try:
                    updated = await self.update_satellite_in_db(db, norad_id, updates)
                    if updated:
                        self.stats["updated"] += 1
                    else:
                        self.stats["skipped"] += 1

                    self.stats["processed"] += 1
                    self.progress["processed_norad_ids"].append(norad_id)

                    # 每 100 条提交一次
                    if idx % 100 == 0:
                        await db.commit()
                        self._save_progress()
                        print(f"  进度: {idx}/{len(satellites)} "
                              f"(更新: {self.stats['updated']}, "
                              f"跳过: {self.stats['skipped']})")

                except Exception as e:
                    print(f"  错误 {norad_id}: {e}")
                    self.stats["errors"] += 1
                    await db.rollback()

            # 最终提交
            await db.commit()
            self._save_progress()

        # 5. 输出统计
        print("\n" + "=" * 60)
        print("数据补充完成!")
        print("=" * 60)
        print(f"总计: {self.stats['total']} 颗卫星")
        print(f"已处理: {self.stats['processed']}")
        print(f"已更新: {self.stats['updated']}")
        print(f"已跳过: {self.stats['skipped']}")
        print(f"错误: {self.stats['errors']}")
        print("=" * 60)


async def main():
    """主函数"""
    parser = argparse.ArgumentParser(description="卫星数据补充脚本")
    parser.add_argument("--batch-size", type=int, default=500, help="批次大小")
    parser.add_argument("--resume", action="store_true", help="从上次中断处继续")
    parser.add_argument("--force", action="store_true", help="跳过确认提示")
    args = parser.parse_args()

    enricher = SatelliteEnricher(batch_size=args.batch_size)
    await enricher.run(resume=args.resume, force=args.force)


if __name__ == "__main__":
    asyncio.run(main())
