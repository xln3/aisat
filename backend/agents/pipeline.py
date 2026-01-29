"""统一数据处理管道"""
import hashlib
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..app.models import Satellite, SatelliteEvent, Source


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


class DataPipeline:
    """统一数据处理管道"""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def process(self, raw_items: List[Dict], source: str) -> List[SatelliteInfo]:
        """处理原始数据并入库

        Args:
            raw_items: 原始数据列表
            source: 来源标识 (gemini_search, browser_scraper, satellite_api)

        Returns:
            处理后的信息列表
        """
        processed = []

        for item in raw_items:
            # 1. 格式标准化
            standardized = self._standardize(item, source)
            if not standardized:
                continue

            # 2. 去重检测
            content_hash = self._compute_hash(standardized)
            if await self._is_duplicate(content_hash):
                continue

            # 3. 实体匹配（尝试关联到已知卫星）
            matched = await self._match_satellite(standardized)

            # 4. 入库
            await self._save(matched, content_hash, source)
            processed.append(matched)

        await self.db.commit()
        return processed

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
        """解析 Gemini 搜索结果"""
        return SatelliteInfo(
            name=item.get("satellite_name", ""),
            source="gemini_search",
            source_url=item.get("source_url", ""),
            event_type="news",
            title=item.get("title", ""),
            summary=item.get("summary", ""),
            content=item.get("summary", ""),
            special_tags=item.get("special_tags", []),
            confidence_score=item.get("confidence", 0.5),
            raw_data=item,
            event_date=self._parse_date(item.get("event_date")),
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
            confidence_score=0.8,  # API 数据可信度较高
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

    def _parse_date(self, date_str: Optional[str]) -> Optional[datetime]:
        """解析日期字符串"""
        if not date_str:
            return None

        # 尝试多种格式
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
        # 使用标题和摘要的前 200 字符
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
            # 精确匹配
            result = await self.db.execute(
                select(Satellite).where(Satellite.name.ilike(info.name))
            )
            sat = result.scalar_one_or_none()
            if sat:
                info.matched_satellite_id = sat.id
                info.norad_id = sat.norad_id

        return info

    async def _save(self, info: SatelliteInfo, content_hash: str, source: str) -> None:
        """保存到数据库"""
        # 获取 source_id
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
            },
            confidence_score=info.confidence_score,
            event_date=info.event_date,
            content_hash=content_hash,
            review_status="pending",
        )

        self.db.add(event)
