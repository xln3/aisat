"""卫星相关 Pydantic schemas"""
from datetime import datetime, date
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict
from uuid import UUID


class SatelliteBase(BaseModel):
    """卫星基础字段"""
    norad_id: int
    name: str
    intl_designator: Optional[str] = None
    satellite_type: Optional[str] = None
    is_special: bool = False
    special_tags: Optional[List[str]] = None
    mass_kg: Optional[float] = None
    size_m: Optional[str] = None
    operator: Optional[str] = None
    country_code: Optional[str] = None
    launch_date: Optional[date] = None
    decay_date: Optional[date] = None
    status: str = 'active'
    constellation: Optional[str] = None


class SatelliteCreate(SatelliteBase):
    """创建卫星请求"""
    tle_line1: Optional[str] = None
    tle_line2: Optional[str] = None


class SatelliteUpdate(BaseModel):
    """更新卫星请求"""
    name: Optional[str] = None
    intl_designator: Optional[str] = None
    satellite_type: Optional[str] = None
    is_special: Optional[bool] = None
    special_tags: Optional[List[str]] = None
    mass_kg: Optional[float] = None
    size_m: Optional[str] = None
    operator: Optional[str] = None
    country_code: Optional[str] = None
    launch_date: Optional[date] = None
    decay_date: Optional[date] = None
    status: Optional[str] = None
    constellation: Optional[str] = None
    tle_line1: Optional[str] = None
    tle_line2: Optional[str] = None


class SatelliteResponse(SatelliteBase):
    """卫星响应"""
    id: UUID
    tle_line1: Optional[str] = None
    tle_line2: Optional[str] = None
    tle_epoch: Optional[datetime] = None
    satnogs_id: Optional[str] = None
    extra_data: Optional[dict] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SatelliteListResponse(BaseModel):
    """卫星列表响应"""
    items: List[SatelliteResponse]
    total: int
    page: int
    page_size: int


class SatellitePosition(BaseModel):
    """卫星位置"""
    norad_id: int
    latitude: float
    longitude: float
    altitude_km: float
    velocity_km_s: Optional[float] = None


class SatelliteBatchPositions(BaseModel):
    """批量卫星位置"""
    timestamp: datetime
    positions: List[SatellitePosition]


class ConstellationResponse(BaseModel):
    """星座响应"""
    id: str
    name: str
    operator: Optional[str] = None
    country_code: Optional[str] = None
    satellite_count: int = 0
    description: Optional[str] = None
    orbit_type: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
