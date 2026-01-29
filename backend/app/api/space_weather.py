"""空间天气 API 路由 - 代理 NOAA SWPC API"""
import asyncio
from datetime import datetime, timedelta
from typing import Optional
import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/space-weather", tags=["space-weather"])

# NOAA SWPC API URLs
SOLAR_WIND_PLASMA_URL = "https://services.swpc.noaa.gov/products/solar-wind/plasma-7-day.json"
KP_INDEX_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"

# 缓存
_cache = {
    "solar_wind": {"data": None, "timestamp": None},
    "kp_index": {"data": None, "timestamp": None},
}
CACHE_TTL = timedelta(minutes=5)  # 5分钟缓存


class SolarWindData(BaseModel):
    """太阳风数据"""
    speed: float           # km/s
    density: float         # particles/cm³
    temperature: float     # K
    timestamp: str


class KpIndexData(BaseModel):
    """地磁 Kp 指数数据"""
    kp_index: float        # 0-9
    timestamp: str
    alert_level: str       # normal, elevated, storm


class SpaceWeatherResponse(BaseModel):
    """空间天气响应"""
    solar_wind: Optional[SolarWindData] = None
    kp_index: Optional[KpIndexData] = None
    cached: bool = False


async def fetch_with_cache(key: str, url: str) -> Optional[list]:
    """带缓存的数据获取"""
    cache_entry = _cache[key]

    # 检查缓存
    if cache_entry["data"] is not None and cache_entry["timestamp"] is not None:
        if datetime.utcnow() - cache_entry["timestamp"] < CACHE_TTL:
            return cache_entry["data"]

    # 获取新数据
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()

            # 更新缓存
            _cache[key]["data"] = data
            _cache[key]["timestamp"] = datetime.utcnow()

            return data
    except Exception as e:
        print(f"Failed to fetch {key}: {e}")
        # 返回过期缓存（如果有）
        return cache_entry["data"]


def parse_solar_wind_data(data: list) -> Optional[SolarWindData]:
    """解析太阳风数据"""
    if not data or len(data) < 2:
        return None

    # 数据格式: [time_tag, density, speed, temperature]
    # 第一行是表头
    try:
        # 获取最新的有效数据（从后往前找）
        for row in reversed(data[1:]):
            if len(row) >= 4 and all(row[i] is not None for i in range(4)):
                try:
                    return SolarWindData(
                        timestamp=row[0],
                        density=float(row[1]) if row[1] else 0,
                        speed=float(row[2]) if row[2] else 0,
                        temperature=float(row[3]) if row[3] else 0,
                    )
                except (ValueError, TypeError):
                    continue
    except Exception:
        pass

    return None


def parse_kp_index_data(data: list) -> Optional[KpIndexData]:
    """解析 Kp 指数数据"""
    if not data or len(data) < 2:
        return None

    # 数据格式: [time_tag, Kp, Kp_fraction, a_running, station_count]
    try:
        # 获取最新数据
        for row in reversed(data[1:]):
            if len(row) >= 2 and row[1] is not None:
                try:
                    kp = float(row[1])
                    # 确定警报级别
                    if kp >= 7:
                        alert_level = "storm"
                    elif kp >= 4:
                        alert_level = "elevated"
                    else:
                        alert_level = "normal"

                    return KpIndexData(
                        timestamp=row[0],
                        kp_index=kp,
                        alert_level=alert_level,
                    )
                except (ValueError, TypeError):
                    continue
    except Exception:
        pass

    return None


@router.get("", response_model=SpaceWeatherResponse)
async def get_space_weather():
    """获取当前空间天气数据"""
    # 并行获取两个数据源
    solar_wind_data, kp_data = await asyncio.gather(
        fetch_with_cache("solar_wind", SOLAR_WIND_PLASMA_URL),
        fetch_with_cache("kp_index", KP_INDEX_URL),
    )

    # 解析数据
    solar_wind = parse_solar_wind_data(solar_wind_data) if solar_wind_data else None
    kp_index = parse_kp_index_data(kp_data) if kp_data else None

    # 检查是否使用了缓存
    cached = (
        _cache["solar_wind"]["timestamp"] is not None and
        datetime.utcnow() - _cache["solar_wind"]["timestamp"] < CACHE_TTL
    )

    return SpaceWeatherResponse(
        solar_wind=solar_wind,
        kp_index=kp_index,
        cached=cached,
    )


@router.get("/solar-wind", response_model=Optional[SolarWindData])
async def get_solar_wind():
    """获取太阳风数据"""
    data = await fetch_with_cache("solar_wind", SOLAR_WIND_PLASMA_URL)
    if not data:
        raise HTTPException(status_code=503, detail="Unable to fetch solar wind data")

    result = parse_solar_wind_data(data)
    if not result:
        raise HTTPException(status_code=503, detail="Unable to parse solar wind data")

    return result


@router.get("/kp-index", response_model=Optional[KpIndexData])
async def get_kp_index():
    """获取 Kp 指数数据"""
    data = await fetch_with_cache("kp_index", KP_INDEX_URL)
    if not data:
        raise HTTPException(status_code=503, detail="Unable to fetch Kp index data")

    result = parse_kp_index_data(data)
    if not result:
        raise HTTPException(status_code=503, detail="Unable to parse Kp index data")

    return result
