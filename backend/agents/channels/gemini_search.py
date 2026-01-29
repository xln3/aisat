"""Gemini + Google 搜索采集通道"""
import asyncio
from typing import List, Dict, Optional
from openai import AsyncOpenAI
import json
import re

from ...app.config import get_settings

settings = get_settings()


class GeminiSearchChannel:
    """使用 Gemini 模型自带的 Google 搜索功能采集卫星新闻"""

    def __init__(self, api_key: Optional[str] = None):
        self.client = AsyncOpenAI(
            api_key=api_key or settings.AIHUBMIX_API_KEY,
            base_url="https://aihubmix.com/v1"
        )

    async def search_satellite_news(self, query: str) -> Dict:
        """搜索卫星相关新闻和信息"""
        try:
            response = await self.client.chat.completions.create(
                model="gemini-2.0-flash-search-preview",
                extra_body={"web_search_options": {}},  # 启用网络搜索
                messages=[
                    {
                        "role": "user",
                        "content": f"""Search for the latest information about: {query}

Focus on:
- AI-enabled satellites
- High-compute satellites
- Embedded AI SoC satellites
- AIRAN communication satellites
- Satellite startups with AI capabilities

Return the information in the following JSON format:
{{
    "items": [
        {{
            "title": "...",
            "summary": "...",
            "satellite_name": "...",
            "source_url": "...",
            "source_name": "...",
            "event_date": "YYYY-MM-DD or null",
            "special_tags": ["AI", "high_compute", etc.],
            "confidence": 0.0-1.0
        }}
    ]
}}

Only include items that are specifically about satellites with AI, computing, or advanced communication capabilities.
Return valid JSON only."""
                    }
                ]
            )

            content = response.choices[0].message.content
            return self._parse_response(content)

        except Exception as e:
            print(f"Gemini search error: {e}")
            return {"items": [], "error": str(e)}

    async def search_special_satellites(self) -> List[Dict]:
        """定期搜索特种卫星最新动态"""
        queries = [
            "AI satellite launch 2026",
            "satellite edge computing news",
            "space AI chip deployment",
            "AIRAN satellite communication",
            "on-orbit AI processing satellite",
            "machine learning satellite constellation",
            "GPU satellite computing",
            "neural network satellite",
            "autonomous satellite AI",
        ]

        results = []
        for query in queries:
            result = await self.search_satellite_news(query)
            items = result.get("items", [])
            for item in items:
                item["search_query"] = query
            results.extend(items)

            # 请求间隔，避免速率限制
            await asyncio.sleep(3)

        return results

    async def search_satellite_by_name(self, satellite_name: str) -> Dict:
        """搜索特定卫星的最新动态"""
        query = f"{satellite_name} satellite latest news updates"
        return await self.search_satellite_news(query)

    def _parse_response(self, content: str) -> Dict:
        """解析 Gemini 响应，提取结构化信息"""
        try:
            # 尝试提取 JSON
            json_match = re.search(r'\{[\s\S]*\}', content)
            if json_match:
                return json.loads(json_match.group())

            # 如果没有 JSON，返回原始内容
            return {"raw": content, "items": []}

        except json.JSONDecodeError:
            return {"raw": content, "items": []}


# 特种卫星关键词
SPECIAL_KEYWORDS = {
    "ai": ["AI", "artificial intelligence", "machine learning", "deep learning",
           "neural network", "inference", "autonomous"],
    "high_compute": ["high-performance computing", "edge computing", "GPU", "TPU",
                     "FPGA", "compute payload", "on-board processing"],
    "ai_soc": ["AI SoC", "embedded AI", "AI chip", "neural processor",
               "AI accelerator", "smart chip"],
    "airan": ["AIRAN", "AI-RAN", "intelligent radio", "cognitive radio",
              "software-defined radio", "smart antenna", "AI communication"],
}


def extract_special_tags(text: str) -> List[str]:
    """从文本中提取特种卫星标签"""
    text_lower = text.lower()
    tags = []

    for tag, keywords in SPECIAL_KEYWORDS.items():
        if any(kw.lower() in text_lower for kw in keywords):
            tags.append(tag)

    return tags
