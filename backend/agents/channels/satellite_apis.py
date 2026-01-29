"""经典卫星 API 直接调用通道"""
import aiohttp
from typing import List, Dict, Optional
from datetime import datetime

from ...app.config import get_settings

settings = get_settings()


class SatelliteAPIChannel:
    """直接调用卫星数据 API"""

    def __init__(self):
        self.n2yo_key = settings.N2YO_API_KEY
        self.spacetrack_user = settings.SPACETRACK_USER
        self.spacetrack_password = settings.SPACETRACK_PASSWORD

    async def fetch_spaceflight_news(self, search: str = "satellite", limit: int = 50) -> List[Dict]:
        """从 Spaceflight News API 获取新闻

        完全免费，无需 API Key
        """
        url = f"https://api.spaceflightnewsapi.net/v4/articles/"
        params = {
            "search": search,
            "limit": limit,
            "ordering": "-published_at",
        }

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    return self._parse_spaceflight_news(data.get("results", []))
                else:
                    print(f"Spaceflight News API error: {resp.status}")
                    return []

    def _parse_spaceflight_news(self, articles: List[Dict]) -> List[Dict]:
        """解析 Spaceflight News API 响应"""
        results = []
        for article in articles:
            results.append({
                "title": article.get("title"),
                "summary": article.get("summary"),
                "content": article.get("summary"),  # API 只提供摘要
                "source_url": article.get("url"),
                "source_name": article.get("news_site"),
                "event_date": article.get("published_at"),
                "image_url": article.get("image_url"),
                "event_type": "news",
            })
        return results

    async def fetch_satnogs_satellites(self, status: str = "alive") -> List[Dict]:
        """从 SatNOGS 获取卫星元数据

        完全免费，无需 API Key
        """
        url = f"https://db.satnogs.org/api/satellites/"
        params = {"status": status}

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=60)) as resp:
                if resp.status == 200:
                    return await resp.json()
                else:
                    print(f"SatNOGS API error: {resp.status}")
                    return []

    async def fetch_satnogs_transmitters(self, satellite_id: str) -> List[Dict]:
        """获取卫星的传输器信息"""
        url = f"https://db.satnogs.org/api/transmitters/"
        params = {"satellite__norad_cat_id": satellite_id}

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    return await resp.json()
                return []

    async def fetch_n2yo_satellite_info(self, norad_id: int) -> Optional[Dict]:
        """从 N2YO 获取卫星详细信息

        需要 API Key
        """
        if not self.n2yo_key:
            return None

        url = f"https://api.n2yo.com/rest/v1/satellite/tle/{norad_id}"
        params = {"apiKey": self.n2yo_key}

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    return await resp.json()
                return None

    async def fetch_n2yo_above(
        self,
        latitude: float,
        longitude: float,
        altitude: float = 0,
        radius: int = 70,
        category: int = 0,
    ) -> List[Dict]:
        """获取当前在指定位置上空的卫星

        需要 API Key
        """
        if not self.n2yo_key:
            return []

        url = f"https://api.n2yo.com/rest/v1/satellite/above/{latitude}/{longitude}/{altitude}/{radius}/{category}"
        params = {"apiKey": self.n2yo_key}

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    return data.get("above", [])
                return []

    # 特种卫星关键词过滤
    SPECIAL_KEYWORDS = [
        "AI", "artificial intelligence", "machine learning",
        "edge computing", "on-board processing", "neural network",
        "AIRAN", "high-performance computing", "GPU", "TPU",
        "embedded AI", "inference", "autonomous", "cognitive",
    ]

    def filter_special_news(self, items: List[Dict]) -> List[Dict]:
        """过滤出可能与特种卫星相关的新闻"""
        special = []
        for item in items:
            text = f"{item.get('title', '')} {item.get('summary', '')}".lower()
            if any(kw.lower() in text for kw in self.SPECIAL_KEYWORDS):
                item["_is_potential_special"] = True
                special.append(item)
        return special

    async def fetch_arxiv_papers(self, query: str = "satellite AI", max_results: int = 20) -> List[Dict]:
        """从 arXiv 获取学术论文

        完全免费
        """
        import xml.etree.ElementTree as ET

        url = "http://export.arxiv.org/api/query"
        params = {
            "search_query": f"all:{query}",
            "start": 0,
            "max_results": max_results,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
        }

        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params, timeout=aiohttp.ClientTimeout(total=30)) as resp:
                if resp.status == 200:
                    content = await resp.text()
                    return self._parse_arxiv_response(content)
                return []

    def _parse_arxiv_response(self, xml_content: str) -> List[Dict]:
        """解析 arXiv API 响应"""
        import xml.etree.ElementTree as ET

        results = []
        root = ET.fromstring(xml_content)

        # arXiv 使用 Atom 命名空间
        ns = {
            "atom": "http://www.w3.org/2005/Atom",
            "arxiv": "http://arxiv.org/schemas/atom",
        }

        for entry in root.findall("atom:entry", ns):
            title = entry.find("atom:title", ns)
            summary = entry.find("atom:summary", ns)
            published = entry.find("atom:published", ns)
            link = entry.find("atom:id", ns)

            authors = []
            for author in entry.findall("atom:author", ns):
                name = author.find("atom:name", ns)
                if name is not None:
                    authors.append(name.text)

            results.append({
                "title": title.text.strip() if title is not None else "",
                "summary": summary.text.strip() if summary is not None else "",
                "source_url": link.text if link is not None else "",
                "source_name": "arXiv",
                "event_date": published.text if published is not None else "",
                "event_type": "news",
                "authors": authors,
            })

        return results
