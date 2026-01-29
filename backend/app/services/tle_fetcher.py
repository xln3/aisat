"""TLE 数据获取服务"""
import asyncio
from datetime import datetime
from typing import List, Dict, Optional
import aiohttp
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Satellite
from ..config import get_settings

settings = get_settings()


class TLEFetcher:
    """TLE 数据获取器"""

    # CelesTrak 数据分类
    CELESTRAK_CATEGORIES = {
        "active": "active",
        "stations": "stations",  # 空间站
        "visual": "visual",      # 可见卫星
        "weather": "weather",    # 气象卫星
        "noaa": "noaa",         # NOAA 卫星
        "goes": "goes",         # GOES 卫星
        "resource": "resource",  # 地球资源
        "sarsat": "sarsat",     # 搜救卫星
        "dmc": "dmc",           # 灾害监测
        "tdrss": "tdrss",       # 跟踪和数据中继
        "argos": "argos",       # ARGOS 数据收集
        "planet": "planet",     # Planet Labs
        "spire": "spire",       # Spire Global
        "geo": "geo",           # 地球同步轨道
        "intelsat": "intelsat", # Intelsat
        "ses": "ses",           # SES
        "iridium": "iridium",   # Iridium
        "iridium-NEXT": "iridium-NEXT",
        "starlink": "starlink", # Starlink
        "oneweb": "oneweb",     # OneWeb
        "orbcomm": "orbcomm",   # Orbcomm
        "globalstar": "globalstar",
        "swarm": "swarm",       # Swarm Technologies
        "amateur": "amateur",   # 业余无线电
        "gps-ops": "gps-ops",   # GPS
        "glo-ops": "glo-ops",   # GLONASS
        "galileo": "galileo",   # Galileo
        "beidou": "beidou",     # 北斗
        "sbas": "sbas",         # 卫星增强系统
        "nnss": "nnss",         # 海军导航
        "musson": "musson",     # 俄罗斯军事
        "science": "science",   # 科学卫星
        "geodetic": "geodetic", # 大地测量
        "engineering": "engineering",
        "education": "education",
        "military": "military",
        "radar": "radar",
        "cubesat": "cubesat",   # 立方星
        "x-comm": "x-comm",     # 实验通信
        "other-comm": "other-comm",
        "satnogs": "satnogs",   # SatNOGS 追踪
        "supplemental/starlink": "supplemental/starlink",
    }

    def __init__(self):
        self.base_url = "https://celestrak.org/NORAD/elements/gp.php"

    async def fetch_category(self, category: str, format: str = "tle") -> List[dict]:
        """从 CelesTrak 获取指定类别的 TLE 数据

        Args:
            category: 类别名称
            format: 数据格式 (tle 或 json)

        Returns:
            卫星数据列表
        """
        url = f"{self.base_url}?GROUP={category}&FORMAT={format}"

        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=60)) as resp:
                if resp.status == 200:
                    if format == "json":
                        data = await resp.json()
                        return self._parse_gp_json(data)
                    else:
                        text = await resp.text()
                        return self._parse_tle_text(text)
                else:
                    print(f"Failed to fetch {category}: {resp.status}")
                    return []

    def _parse_tle_text(self, text: str) -> List[dict]:
        """解析 TLE 文本格式数据"""
        satellites = []
        lines = text.strip().split('\n')

        i = 0
        while i < len(lines) - 2:
            name_line = lines[i].strip()
            line1 = lines[i + 1].strip()
            line2 = lines[i + 2].strip()

            # 验证是否是有效的 TLE 数据
            if line1.startswith('1 ') and line2.startswith('2 '):
                try:
                    norad_id = int(line1[2:7])
                    intl_designator = line1[9:17].strip()

                    # 解析轨道参数
                    inclination = float(line2[8:16])
                    eccentricity = float('0.' + line2[26:33])
                    mean_motion = float(line2[52:63])
                    period = 1440.0 / mean_motion if mean_motion > 0 else 0

                    satellites.append({
                        "norad_id": norad_id,
                        "name": name_line,
                        "intl_designator": intl_designator,
                        "tle_line1": line1,
                        "tle_line2": line2,
                        "inclination": inclination,
                        "eccentricity": eccentricity,
                        "mean_motion": mean_motion,
                        "period": period,
                    })
                except (ValueError, IndexError) as e:
                    print(f"Failed to parse TLE: {e}")

                i += 3
            else:
                i += 1

        return satellites

    async def fetch_all_active(self) -> List[dict]:
        """获取所有活跃卫星"""
        return await self.fetch_category("active")

    async def fetch_multiple_categories(self, categories: List[str]) -> List[dict]:
        """批量获取多个类别

        Args:
            categories: 类别名称列表

        Returns:
            合并后的卫星数据列表
        """
        tasks = [self.fetch_category(cat) for cat in categories]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        all_satellites = []
        seen_norad_ids = set()

        for result in results:
            if isinstance(result, Exception):
                continue
            for sat in result:
                if sat["norad_id"] not in seen_norad_ids:
                    seen_norad_ids.add(sat["norad_id"])
                    all_satellites.append(sat)

        return all_satellites

    async def fetch_by_norad_id(self, norad_id: int) -> Optional[dict]:
        """通过 NORAD ID 获取单颗卫星数据

        Args:
            norad_id: NORAD 编号

        Returns:
            卫星数据或 None
        """
        url = f"{self.base_url}?CATNR={norad_id}&FORMAT=json"

        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    satellites = self._parse_gp_json(data)
                    return satellites[0] if satellites else None
                return None

    def _parse_gp_json(self, data: List[dict]) -> List[dict]:
        """解析 CelesTrak GP JSON 格式数据"""
        satellites = []

        for item in data:
            try:
                # 提取 TLE 行
                tle_line1 = item.get("TLE_LINE1", "")
                tle_line2 = item.get("TLE_LINE2", "")

                # 从 TLE 行提取 NORAD ID
                norad_id = int(tle_line1[2:7]) if tle_line1 else int(item.get("NORAD_CAT_ID", 0))

                satellites.append({
                    "norad_id": norad_id,
                    "name": item.get("OBJECT_NAME", ""),
                    "intl_designator": item.get("OBJECT_ID", ""),
                    "tle_line1": tle_line1,
                    "tle_line2": tle_line2,
                    "epoch": item.get("EPOCH"),
                    "mean_motion": item.get("MEAN_MOTION"),
                    "eccentricity": item.get("ECCENTRICITY"),
                    "inclination": item.get("INCLINATION"),
                    "period": item.get("PERIOD"),
                    "apoapsis": item.get("APOAPSIS"),
                    "periapsis": item.get("PERIAPSIS"),
                    "object_type": item.get("OBJECT_TYPE"),
                    "country_code": item.get("COUNTRY_CODE"),
                    "launch_date": item.get("LAUNCH_DATE"),
                    "decay_date": item.get("DECAY_DATE"),
                })
            except (ValueError, KeyError) as e:
                print(f"Failed to parse satellite: {e}")
                continue

        return satellites

    async def update_database(
        self,
        db: AsyncSession,
        satellites: List[dict],
        mark_special: bool = False,
    ) -> dict:
        """将 TLE 数据更新到数据库

        Args:
            db: 数据库会话
            satellites: 卫星数据列表
            mark_special: 是否自动标记特种卫星

        Returns:
            统计信息
        """
        stats = {"added": 0, "updated": 0, "skipped": 0}

        for sat_data in satellites:
            norad_id = sat_data["norad_id"]

            # 查找现有记录
            result = await db.execute(
                select(Satellite).where(Satellite.norad_id == norad_id)
            )
            existing = result.scalar_one_or_none()

            if existing:
                # 更新 TLE 数据
                existing.tle_line1 = sat_data["tle_line1"]
                existing.tle_line2 = sat_data["tle_line2"]
                if sat_data.get("epoch"):
                    existing.tle_epoch = datetime.fromisoformat(sat_data["epoch"].replace("Z", "+00:00"))
                existing.updated_at = datetime.utcnow()
                stats["updated"] += 1
            else:
                # 创建新记录
                new_sat = Satellite(
                    norad_id=norad_id,
                    name=sat_data["name"],
                    intl_designator=sat_data.get("intl_designator"),
                    tle_line1=sat_data["tle_line1"],
                    tle_line2=sat_data["tle_line2"],
                    country_code=sat_data.get("country_code"),
                    status="active" if not sat_data.get("decay_date") else "decayed",
                )

                # 解析发射日期
                if sat_data.get("launch_date"):
                    try:
                        new_sat.launch_date = datetime.strptime(
                            sat_data["launch_date"], "%Y-%m-%d"
                        ).date()
                    except ValueError:
                        pass

                # 自动识别星座
                name_lower = sat_data["name"].lower()
                if "starlink" in name_lower:
                    new_sat.constellation = "starlink"
                elif "oneweb" in name_lower:
                    new_sat.constellation = "oneweb"
                elif "iridium" in name_lower:
                    new_sat.constellation = "iridium"
                elif "gps" in name_lower or "navstar" in name_lower:
                    new_sat.constellation = "gps"
                elif "glonass" in name_lower:
                    new_sat.constellation = "glonass"
                elif "galileo" in name_lower:
                    new_sat.constellation = "galileo"
                elif "beidou" in name_lower:
                    new_sat.constellation = "beidou"
                elif "planet" in name_lower or "dove" in name_lower or "flock" in name_lower:
                    new_sat.constellation = "planet"
                elif "spire" in name_lower or "lemur" in name_lower:
                    new_sat.constellation = "spire"

                db.add(new_sat)
                stats["added"] += 1

        await db.commit()
        return stats


# 全局实例
tle_fetcher = TLEFetcher()
