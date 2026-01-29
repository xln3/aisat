"""Gemini + Google 搜索采集通道 - 专注于AI卫星识别"""
import asyncio
from typing import List, Dict, Optional
from openai import AsyncOpenAI
import json
import re

from app.config import get_settings

settings = get_settings()


# 已知的AI卫星项目和关键信息（种子数据）
KNOWN_AI_SATELLITE_PROJECTS = [
    # ESA 项目
    {"name": "PhiSat-1", "norad_id": 46026, "operator": "ESA", "tags": ["ai", "ai_soc"],
     "chip": "Intel Movidius Myriad 2", "status": "active"},
    {"name": "PhiSat-2", "norad_id": 60470, "operator": "ESA", "tags": ["ai", "ai_soc", "high_compute"],
     "chip": "AI accelerator", "status": "active"},
    {"name": "OPS-SAT", "norad_id": 44878, "operator": "ESA", "tags": ["ai", "high_compute"],
     "chip": "Cyclone V SoC FPGA", "status": "decayed"},

    # Planetek/D-Orbit AI eXpress
    {"name": "AIX-1", "aliases": ["AI eXpress 1"], "operator": "Planetek/D-Orbit",
     "tags": ["ai", "high_compute"], "chip": "PolarFire SoC", "status": "active"},
    {"name": "AIX-1p", "aliases": ["AI eXpress 1p"], "operator": "Planetek/D-Orbit",
     "tags": ["ai", "high_compute"], "status": "active"},
    {"name": "AIX-1+", "aliases": ["AI eXpress 1 Plus"], "operator": "Planetek/D-Orbit",
     "tags": ["ai", "high_compute"], "chip": "PolarFire SoC", "status": "active"},

    # Satellogic (GPU卫星)
    {"name": "NewSat", "aliases": ["NuSat", "ÑuSat"], "operator": "Satellogic",
     "tags": ["ai", "high_compute"], "chip": "GPU", "status": "active", "is_constellation": True},

    # 中国三体星座
    {"name": "Three-Body Computing", "aliases": ["三体计算星座", "Star-Compute"],
     "operator": "ADA Space/Zhejiang Lab", "tags": ["ai", "high_compute"],
     "chip": "8B parameter AI model, 744 TOPS", "status": "active", "is_constellation": True},

    # NASA/HPE
    {"name": "Spaceborne Computer-2", "operator": "NASA/HPE", "tags": ["ai", "high_compute"],
     "chip": "HPE Edgeline with Nvidia GPU", "location": "ISS", "status": "active"},
    {"name": "Spaceborne Computer-3", "operator": "NASA/HPE", "tags": ["ai", "high_compute"],
     "status": "active"},

    # 其他项目
    {"name": "HyperScout", "operator": "Cosine/ESA", "tags": ["ai", "ai_soc"],
     "chip": "Intel Movidius", "status": "active"},
    {"name": "Proba-3", "norad_id": None, "operator": "ESA", "tags": ["ai"],
     "chip": "ADPMS", "status": "active"},
]

# 需要追踪的AI卫星公司和项目
AI_SATELLITE_COMPANIES = [
    "Satellogic", "Planetek", "D-Orbit", "Ubotica", "SkyServe",
    "Ramon.Space", "Axiom Space", "ADA Space", "Zhejiang Lab",
    "STAR.VISION", "ReOrbit", "Spire Global", "Planet Labs"
]

# 精确搜索查询（针对具体卫星和项目）
TARGETED_SEARCH_QUERIES = [
    # 具体卫星项目
    "PhiSat-2 ESA satellite AI onboard processing status 2024 2025",
    "AI eXpress AIX satellite Planetek D-Orbit orbit status",
    "Satellogic NewSat NuSat GPU AI satellite constellation",
    "Three-Body Computing Constellation China ADA Space satellite",
    "Spaceborne Computer ISS NASA HPE AI",
    "OPS-SAT ESA AI experiments satellite",

    # AI芯片在卫星上的应用
    "Intel Movidius Myriad satellite space AI chip",
    "Nvidia GPU satellite edge computing space",
    "Xilinx FPGA satellite AI inference",
    "Google TPU satellite space computing",

    # 公司和新项目
    "Ubotica AI satellite software CogniSAT",
    "SkyServe satellite edge AI processing",
    "Ramon.Space NuPod satellite computing",

    # 技术趋势
    "satellite onboard AI processing launch 2024 2025",
    "earth observation satellite machine learning edge",
    "LEO satellite AI inference real-time",
]


class GeminiSearchChannel:
    """使用 Gemini 进行精准AI卫星信息采集"""

    def __init__(self, api_key: Optional[str] = None):
        self.client = AsyncOpenAI(
            api_key=api_key or settings.AIHUBMIX_API_KEY,
            base_url="https://aihubmix.com/v1"
        )

    async def search_ai_satellite_info(self, query: str) -> Dict:
        """搜索AI卫星相关信息，要求高质量结果"""
        try:
            # 使用带搜索功能的Gemini模型
            model = "gemini-3-flash-preview-search"
            extra_body = {"web_search_options": {}}

            response = await self.client.chat.completions.create(
                model=model,
                extra_body=extra_body if extra_body else None,
                messages=[
                    {
                        "role": "user",
                        "content": f"""Search for: {query}

I need information about REAL artificial satellites (spacecraft orbiting Earth) that have AI/ML processing capabilities onboard.

For each satellite found, extract:
1. Satellite name (official designation)
2. NORAD catalog ID if mentioned (5-digit number)
3. Operator/Owner organization
4. AI/computing hardware (chip type: GPU, TPU, FPGA, Movidius, etc.)
5. Current operational status (active, launched, planned, decayed)
6. Launch date if known
7. Key AI capabilities

IMPORTANT FILTERS:
- ONLY include actual spacecraft/satellites, NOT ground systems
- ONLY include satellites with confirmed AI/ML/edge computing capabilities
- Exclude general news about AI that doesn't mention specific satellites
- Exclude academic papers unless they describe real deployed satellites

Return JSON format:
{{
    "satellites": [
        {{
            "name": "official satellite name",
            "norad_id": 12345 or null,
            "operator": "organization name",
            "ai_hardware": "chip/processor type",
            "ai_capabilities": ["capability1", "capability2"],
            "status": "active/launched/planned/decayed",
            "launch_date": "YYYY-MM-DD or null",
            "source_url": "reference URL",
            "confidence": 0.0-1.0
        }}
    ],
    "news": [
        {{
            "title": "news title",
            "summary": "brief summary",
            "satellite_names": ["sat1", "sat2"],
            "source_url": "URL",
            "date": "YYYY-MM-DD or null"
        }}
    ]
}}

Return ONLY valid JSON, no other text."""
                    }
                ]
            )

            content = response.choices[0].message.content
            return self._parse_response(content)

        except Exception as e:
            print(f"Gemini search error for '{query}': {e}")
            return {"satellites": [], "news": [], "error": str(e)}

    async def search_special_satellites(self) -> List[Dict]:
        """执行全面的AI卫星搜索"""
        all_results = []
        seen_satellites = set()  # 去重

        print(f"Starting AI satellite search with {len(TARGETED_SEARCH_QUERIES)} queries...")

        for i, query in enumerate(TARGETED_SEARCH_QUERIES):
            print(f"  [{i+1}/{len(TARGETED_SEARCH_QUERIES)}] Searching: {query[:50]}...")

            result = await self.search_ai_satellite_info(query)

            # 处理卫星信息
            for sat in result.get("satellites", []):
                sat_key = sat.get("name", "").lower()
                if sat_key and sat_key not in seen_satellites:
                    seen_satellites.add(sat_key)
                    # 转换为标准格式
                    all_results.append({
                        "title": f"AI Satellite: {sat.get('name', 'Unknown')}",
                        "summary": f"Operator: {sat.get('operator', 'Unknown')}. "
                                   f"AI Hardware: {sat.get('ai_hardware', 'Unknown')}. "
                                   f"Status: {sat.get('status', 'unknown')}. "
                                   f"Capabilities: {', '.join(sat.get('ai_capabilities', []))}",
                        "satellite_name": sat.get("name"),
                        "norad_id": sat.get("norad_id"),
                        "source_url": sat.get("source_url", ""),
                        "source_name": "gemini_search",
                        "event_date": sat.get("launch_date"),
                        "special_tags": self._determine_tags(sat),
                        "confidence": sat.get("confidence", 0.7),
                        "event_type": "satellite_info",
                        "extracted_data": {
                            "operator": sat.get("operator"),
                            "ai_hardware": sat.get("ai_hardware"),
                            "ai_capabilities": sat.get("ai_capabilities", []),
                            "status": sat.get("status"),
                        },
                        "search_query": query,
                    })

            # 处理新闻
            for news in result.get("news", []):
                if news.get("title"):
                    all_results.append({
                        "title": news.get("title"),
                        "summary": news.get("summary", ""),
                        "satellite_name": ", ".join(news.get("satellite_names", [])) or None,
                        "source_url": news.get("source_url", ""),
                        "source_name": "gemini_search",
                        "event_date": news.get("date"),
                        "special_tags": ["ai"],  # 默认AI标签
                        "confidence": 0.6,
                        "event_type": "news",
                        "search_query": query,
                    })

            # 请求间隔
            await asyncio.sleep(2)

        print(f"Search complete. Found {len(all_results)} items ({len(seen_satellites)} unique satellites)")
        return all_results

    async def verify_satellite_status(self, satellite_name: str, norad_id: Optional[int] = None) -> Dict:
        """验证特定卫星的当前状态"""
        query = f"{satellite_name} satellite"
        if norad_id:
            query += f" NORAD {norad_id}"
        query += " current status orbit 2024 2025"

        try:
            response = await self.client.chat.completions.create(
                model="gemini-3-flash-preview-search",
                extra_body={"web_search_options": {}},
                messages=[
                    {
                        "role": "user",
                        "content": f"""Search for the current status of satellite: {satellite_name}
{f'NORAD ID: {norad_id}' if norad_id else ''}

Find:
1. Is the satellite still operational?
2. Current orbital status (active in orbit, decayed, deorbited)
3. Recent activities or news
4. Any AI/computing experiments conducted

Return JSON:
{{
    "satellite_name": "{satellite_name}",
    "norad_id": {norad_id or 'null'},
    "operational_status": "active/inactive/decayed/unknown",
    "last_contact": "date or null",
    "recent_activities": ["activity1", "activity2"],
    "ai_experiments": ["experiment1"],
    "sources": ["url1", "url2"],
    "confidence": 0.0-1.0
}}"""
                    }
                ]
            )
            return self._parse_response(response.choices[0].message.content)
        except Exception as e:
            return {"error": str(e), "satellite_name": satellite_name}

    async def search_satellite_by_name(self, satellite_name: str) -> Dict:
        """搜索特定卫星的详细信息"""
        return await self.verify_satellite_status(satellite_name)

    def _determine_tags(self, sat_info: Dict) -> List[str]:
        """根据卫星信息确定特种标签"""
        tags = []

        # 检查AI硬件
        hardware = (sat_info.get("ai_hardware", "") or "").lower()
        capabilities = " ".join(sat_info.get("ai_capabilities", [])).lower()
        combined = f"{hardware} {capabilities}"

        # AI标签
        if any(kw in combined for kw in ["ai", "ml", "machine learning", "neural", "inference", "deep learning"]):
            tags.append("ai")

        # 高算力标签
        if any(kw in combined for kw in ["gpu", "tpu", "high-performance", "supercomputer", "tops", "tflops"]):
            tags.append("high_compute")

        # AI SoC标签
        if any(kw in combined for kw in ["movidius", "myriad", "soc", "embedded", "fpga", "asic", "vpu"]):
            tags.append("ai_soc")

        # AIRAN标签
        if any(kw in combined for kw in ["airan", "ai-ran", "cognitive radio", "smart antenna"]):
            tags.append("airan")

        # 如果没有检测到标签但确实是AI卫星，默认给ai标签
        if not tags and sat_info.get("ai_hardware"):
            tags.append("ai")

        return tags

    def _parse_response(self, content: str) -> Dict:
        """解析Gemini响应"""
        try:
            # 尝试提取JSON块
            json_match = re.search(r'\{[\s\S]*\}', content)
            if json_match:
                return json.loads(json_match.group())
            return {"raw": content, "satellites": [], "news": []}
        except json.JSONDecodeError as e:
            print(f"JSON parse error: {e}")
            return {"raw": content, "satellites": [], "news": [], "parse_error": str(e)}

    def get_known_ai_satellites(self) -> List[Dict]:
        """返回已知AI卫星的种子数据"""
        return KNOWN_AI_SATELLITE_PROJECTS.copy()


# 特种卫星关键词（用于内容过滤）
SPECIAL_KEYWORDS = {
    "ai": ["AI", "artificial intelligence", "machine learning", "deep learning",
           "neural network", "inference", "autonomous", "computer vision"],
    "high_compute": ["high-performance computing", "edge computing", "GPU", "TPU",
                     "FPGA", "compute payload", "on-board processing", "TOPS", "TFLOPS",
                     "supercomputer", "data center"],
    "ai_soc": ["AI SoC", "embedded AI", "AI chip", "neural processor",
               "AI accelerator", "Movidius", "Myriad", "VPU", "NPU"],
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


def is_relevant_content(title: str, summary: str) -> bool:
    """判断内容是否与AI卫星相关（过滤无关内容）"""
    combined = f"{title} {summary}".lower()

    # 必须包含卫星相关词
    satellite_keywords = ["satellite", "spacecraft", "orbit", "leo", "geo", "cubesat",
                          "nanosatellite", "microsatellite", "esa", "nasa", "space"]
    has_satellite = any(kw in combined for kw in satellite_keywords)

    # 必须包含AI/计算相关词
    ai_keywords = ["ai", "artificial intelligence", "machine learning", "gpu", "tpu",
                   "edge computing", "onboard processing", "neural", "inference"]
    has_ai = any(kw in combined for kw in ai_keywords)

    # 排除明显无关的内容
    exclude_keywords = ["astronomy satellite", "natural satellite", "moon", "jupiter",
                        "saturn", "galaxy", "star formation", "exoplanet"]
    is_excluded = any(kw in combined for kw in exclude_keywords)

    return has_satellite and has_ai and not is_excluded
