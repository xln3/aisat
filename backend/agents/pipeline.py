"""统一数据处理管道 - 支持AI卫星识别和标记"""
import hashlib
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID

from sqlalchemy import select, or_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Satellite, SatelliteEvent, Source


@dataclass
class SatelliteInfo:
    """标准化的卫星信息结构"""
    name: str
    norad_id: Optional[int] = None
    source: str = ""
    source_url: str = ""
    event_type: str = "news"
    title: str = ""
    summary: str = ""
    content: str = ""
    special_tags: List[str] = field(default_factory=list)
    technical_details: Dict[str, Any] = field(default_factory=dict)
    confidence_score: float = 0.5
    raw_data: Dict[str, Any] = field(default_factory=dict)
    event_date: Optional[datetime] = None
    matched_satellite_id: Optional[UUID] = None
    # 新增字段
    operator: Optional[str] = None
    ai_hardware: Optional[str] = None
    ai_capabilities: List[str] = field(default_factory=list)
    status: Optional[str] = None


class DataPipeline:
    """统一数据处理管道"""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def process(self, raw_items: List[Dict], source: str) -> List[SatelliteInfo]:
        """处理原始数据并入库"""
        processed = []

        for item in raw_items:
            # 1. 格式标准化
            standardized = self._standardize(item, source)
            if not standardized:
                continue

            # 2. 内容质量过滤
            if not self._is_quality_content(standardized):
                print(f"  Filtered low-quality: {standardized.title[:50]}...")
                continue

            # 3. 去重检测
            content_hash = self._compute_hash(standardized)
            if await self._is_duplicate(content_hash):
                continue

            # 4. 实体匹配（尝试关联到已知卫星）
            matched = await self._match_satellite(standardized)

            # 5. 更新卫星的特种标记（如果匹配到）
            if matched.matched_satellite_id and matched.special_tags:
                await self._update_satellite_special_tags(matched)

            # 6. 入库
            await self._save(matched, content_hash, source)
            processed.append(matched)

        await self.db.commit()
        return processed

    async def process_known_ai_satellites(self, known_satellites: List[Dict]) -> int:
        """处理已知AI卫星种子数据，标记数据库中对应的卫星"""
        updated_count = 0

        for sat_data in known_satellites:
            norad_id = sat_data.get("norad_id")
            name = sat_data.get("name", "")
            aliases = sat_data.get("aliases", [])
            tags = sat_data.get("tags", [])

            # 查找匹配的卫星
            satellite = None

            if norad_id:
                result = await self.db.execute(
                    select(Satellite).where(Satellite.norad_id == norad_id)
                )
                satellite = result.scalar_one_or_none()

            if not satellite and name:
                # 按名称搜索
                search_names = [name] + aliases
                for search_name in search_names:
                    # 先尝试精确匹配
                    result = await self.db.execute(
                        select(Satellite).where(
                            Satellite.name.ilike(search_name)
                        ).limit(1)
                    )
                    satellite = result.scalar_one_or_none()
                    if satellite:
                        break

                    # 再尝试模糊匹配
                    result = await self.db.execute(
                        select(Satellite).where(
                            Satellite.name.ilike(f"%{search_name}%")
                        ).limit(1)
                    )
                    satellite = result.scalar_one_or_none()
                    if satellite:
                        break

            if satellite:
                # 更新特种标记
                existing_tags = set(satellite.special_tags or [])
                new_tags = existing_tags.union(set(tags))

                satellite.is_special = True
                satellite.special_tags = list(new_tags)

                # 更新operator如果有
                if sat_data.get("operator") and not satellite.operator:
                    satellite.operator = sat_data.get("operator")

                # 存储额外信息到extra_data
                extra = satellite.extra_data or {}
                if sat_data.get("chip"):
                    extra["ai_hardware"] = sat_data.get("chip")
                if sat_data.get("status"):
                    extra["ai_status"] = sat_data.get("status")
                satellite.extra_data = extra

                updated_count += 1
                print(f"  Marked as special: {satellite.name} (NORAD {satellite.norad_id}) - tags: {new_tags}")

        await self.db.commit()
        return updated_count

    def _standardize(self, item: Dict, source: str) -> Optional[SatelliteInfo]:
        """将不同来源的数据标准化"""
        try:
            if source == "gemini_search":
                return self._parse_gemini_result(item)
            elif source == "satellite_api":
                return self._parse_api_result(item)
            elif source == "browser_scraper":
                return self._parse_scraper_result(item)
            else:
                return self._parse_generic(item)
        except Exception as e:
            print(f"Standardization error: {e}")
            return None

    def _parse_gemini_result(self, item: Dict) -> SatelliteInfo:
        """解析 Gemini 搜索结果（新格式）"""
        # 提取extracted_data
        extracted = item.get("extracted_data", {})

        return SatelliteInfo(
            name=item.get("satellite_name", ""),
            norad_id=item.get("norad_id"),
            source="gemini_search",
            source_url=item.get("source_url", ""),
            event_type=item.get("event_type", "news"),
            title=item.get("title", ""),
            summary=item.get("summary", ""),
            content=item.get("summary", ""),
            special_tags=item.get("special_tags", []),
            confidence_score=item.get("confidence", 0.5),
            raw_data=item,
            event_date=self._parse_date(item.get("event_date")),
            # 新增字段
            operator=extracted.get("operator"),
            ai_hardware=extracted.get("ai_hardware"),
            ai_capabilities=extracted.get("ai_capabilities", []),
            status=extracted.get("status"),
            technical_details={
                "operator": extracted.get("operator"),
                "ai_hardware": extracted.get("ai_hardware"),
                "ai_capabilities": extracted.get("ai_capabilities", []),
                "status": extracted.get("status"),
                "search_query": item.get("search_query"),
            },
        )

    def _parse_api_result(self, item: Dict) -> SatelliteInfo:
        """解析 API 结果"""
        return SatelliteInfo(
            name=item.get("satellite_name", ""),
            source="satellite_api",
            source_url=item.get("source_url", ""),
            event_type=item.get("event_type", "news"),
            title=item.get("title", ""),
            summary=item.get("summary", ""),
            content=item.get("content", item.get("summary", "")),
            special_tags=item.get("special_tags", []),
            confidence_score=0.8,
            raw_data=item,
            event_date=self._parse_date(item.get("event_date")),
        )

    def _parse_scraper_result(self, item: Dict) -> SatelliteInfo:
        """解析浏览器爬取结果"""
        return SatelliteInfo(
            name=item.get("satellite_name", ""),
            source="browser_scraper",
            source_url=item.get("url", ""),
            event_type="news",
            title=item.get("title", ""),
            summary=item.get("summary", item.get("excerpt", "")),
            content=item.get("content", ""),
            special_tags=item.get("special_tags", []),
            confidence_score=0.6,
            raw_data=item,
            event_date=self._parse_date(item.get("date")),
        )

    def _parse_generic(self, item: Dict) -> SatelliteInfo:
        """通用解析"""
        return SatelliteInfo(
            name=item.get("name", item.get("satellite_name", "")),
            source=item.get("source", "unknown"),
            source_url=item.get("url", item.get("source_url", "")),
            title=item.get("title", ""),
            summary=item.get("summary", ""),
            content=item.get("content", ""),
            raw_data=item,
        )

    def _is_quality_content(self, info: SatelliteInfo) -> bool:
        """判断内容质量是否足够"""
        # 必须有标题
        if not info.title or len(info.title) < 10:
            return False

        combined = f"{info.title} {info.summary}".lower()

        # 排除明显无关的内容（天文学中的"卫星"等）
        exclude_patterns = [
            "natural satellite",
            "moon of jupiter",
            "moon of saturn",
            "exoplanet",
            "galaxy cluster",
            "star formation",
            "andromeda",
            "m31 satellite",  # 仙女座星系的卫星星系
            "dwarf galaxy",
            "milky way satellite",
        ]
        if any(pattern in combined for pattern in exclude_patterns):
            return False

        # 对于satellite_info类型，要求有明确的卫星信息
        if info.event_type == "satellite_info":
            if not info.name and not info.norad_id:
                return False

        return True

    def _parse_date(self, date_str: Optional[str]) -> Optional[datetime]:
        """解析日期字符串"""
        if not date_str:
            return None

        formats = [
            "%Y-%m-%d",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%dT%H:%M:%SZ",
            "%Y-%m-%dT%H:%M:%S.%fZ",
            "%Y-%m-%dT%H:%M:%S%z",
        ]

        for fmt in formats:
            try:
                return datetime.strptime(date_str.replace("+00:00", "Z").replace("Z", ""), fmt.replace("Z", ""))
            except ValueError:
                continue

        return None

    def _compute_hash(self, info: SatelliteInfo) -> str:
        """计算内容哈希用于去重"""
        content = f"{info.title}:{info.summary[:200] if info.summary else ''}"
        return hashlib.sha256(content.encode()).hexdigest()

    async def _is_duplicate(self, content_hash: str) -> bool:
        """检查是否已存在"""
        result = await self.db.execute(
            select(SatelliteEvent).where(SatelliteEvent.content_hash == content_hash)
        )
        return result.scalar_one_or_none() is not None

    async def _match_satellite(self, info: SatelliteInfo) -> SatelliteInfo:
        """尝试将信息匹配到已知卫星"""
        # 优先使用 NORAD ID
        if info.norad_id:
            result = await self.db.execute(
                select(Satellite).where(Satellite.norad_id == info.norad_id)
            )
            sat = result.scalar_one_or_none()
            if sat:
                info.matched_satellite_id = sat.id
                return info

        # 尝试名称匹配
        if info.name:
            # 清理名称
            clean_name = info.name.strip()

            # 精确匹配
            result = await self.db.execute(
                select(Satellite).where(Satellite.name.ilike(clean_name))
            )
            sat = result.scalar_one_or_none()

            if not sat:
                # 模糊匹配（包含关系）
                result = await self.db.execute(
                    select(Satellite).where(
                        or_(
                            Satellite.name.ilike(f"%{clean_name}%"),
                            func.lower(Satellite.name).contains(clean_name.lower())
                        )
                    ).limit(1)
                )
                sat = result.scalar_one_or_none()

            if sat:
                info.matched_satellite_id = sat.id
                info.norad_id = sat.norad_id

        return info

    async def _update_satellite_special_tags(self, info: SatelliteInfo) -> None:
        """更新匹配到的卫星的特种标记"""
        if not info.matched_satellite_id or not info.special_tags:
            return

        result = await self.db.execute(
            select(Satellite).where(Satellite.id == info.matched_satellite_id)
        )
        satellite = result.scalar_one_or_none()

        if satellite:
            # 合并标签
            existing_tags = set(satellite.special_tags or [])
            new_tags = existing_tags.union(set(info.special_tags))

            if new_tags != existing_tags:
                satellite.is_special = True
                satellite.special_tags = list(new_tags)

                # 存储技术细节
                extra = satellite.extra_data or {}
                if info.ai_hardware:
                    extra["ai_hardware"] = info.ai_hardware
                if info.ai_capabilities:
                    extra["ai_capabilities"] = info.ai_capabilities
                if info.operator and not satellite.operator:
                    satellite.operator = info.operator
                satellite.extra_data = extra

                print(f"  Updated satellite {satellite.name}: tags={new_tags}")

    async def _save(self, info: SatelliteInfo, content_hash: str, source: str) -> None:
        """保存到数据库"""
        source_map = {
            "gemini_search": "gemini_search",
            "satellite_api": "spaceflight_news_api",
            "browser_scraper": None,
        }
        source_id = source_map.get(source)

        event = SatelliteEvent(
            satellite_id=info.matched_satellite_id,
            event_type=info.event_type,
            title=info.title,
            content=info.content,
            summary=info.summary,
            source_id=source_id,
            source_url=info.source_url,
            source_name=info.source,
            extracted_data={
                "special_tags": info.special_tags,
                "technical_details": info.technical_details,
                "operator": info.operator,
                "ai_hardware": info.ai_hardware,
                "ai_capabilities": info.ai_capabilities,
                "status": info.status,
            },
            confidence_score=info.confidence_score,
            event_date=info.event_date,
            content_hash=content_hash,
            review_status="pending",
        )

        self.db.add(event)
