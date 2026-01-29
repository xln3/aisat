"""卫星相关数据模型"""
from datetime import datetime, date
from typing import Optional, List
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, Date, DateTime,
    Text, ForeignKey, ARRAY
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid

from ..database import Base


class Satellite(Base):
    """卫星主数据表"""
    __tablename__ = "satellites"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    norad_id = Column(Integer, unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    intl_designator = Column(String(20))

    # 分类
    satellite_type = Column(String(50))
    is_special = Column(Boolean, default=False)
    special_tags = Column(ARRAY(Text))

    # 物理参数
    mass_kg = Column(Float)
    size_m = Column(String(50))

    # 运营信息
    operator = Column(String(255))
    country_code = Column(String(10))
    launch_date = Column(Date)
    decay_date = Column(Date)

    # 状态
    status = Column(String(20), default='active')
    constellation = Column(String(100))

    # TLE 数据
    tle_line1 = Column(Text)
    tle_line2 = Column(Text)
    tle_epoch = Column(DateTime(timezone=True))

    # 元数据
    satnogs_id = Column(String(50))
    extra_data = Column(JSONB, default={})

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    events = relationship("SatelliteEvent", back_populates="satellite")


class SatelliteStatus(Base):
    """卫星状态时序表"""
    __tablename__ = "satellite_status"

    time = Column(DateTime(timezone=True), primary_key=True)
    satellite_id = Column(UUID(as_uuid=True), ForeignKey("satellites.id", ondelete="CASCADE"), primary_key=True)

    # 位置
    latitude = Column(Float)
    longitude = Column(Float)
    altitude_km = Column(Float)

    # 速度和姿态
    velocity_km_s = Column(Float)
    inclination_deg = Column(Float)

    # 轨道参数
    apogee_km = Column(Float)
    perigee_km = Column(Float)
    period_minutes = Column(Float)
    eccentricity = Column(Float)

    # 可见性
    is_sunlit = Column(Boolean)


class Constellation(Base):
    """星座表"""
    __tablename__ = "constellations"

    id = Column(String(50), primary_key=True)
    name = Column(String(255), nullable=False)
    operator = Column(String(255))
    country_code = Column(String(10))
    satellite_count = Column(Integer, default=0)
    description = Column(Text)
    orbit_type = Column(String(50))  # LEO, MEO, GEO

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
