"""事件相关数据模型"""
from datetime import datetime
from sqlalchemy import (
    Column, String, Float, Text, DateTime, ForeignKey
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid

from ..database import Base


class Source(Base):
    """信源表"""
    __tablename__ = "sources"

    id = Column(String(50), primary_key=True)
    name = Column(String(255), nullable=False)
    type = Column(String(50), nullable=False)  # api, website, academic, ai_search
    url = Column(Text)
    reliability = Column(String(20), nullable=False)  # official, high, academic, community, aggregator
    description = Column(Text)
    update_frequency = Column(String(50))
    requires_auth = Column(String, default=False)
    is_active = Column(String, default=True)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    events = relationship("SatelliteEvent", back_populates="source")


class SatelliteEvent(Base):
    """卫星动态信息表"""
    __tablename__ = "satellite_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    satellite_id = Column(UUID(as_uuid=True), ForeignKey("satellites.id", ondelete="SET NULL"))

    # 事件信息
    event_type = Column(String(50), nullable=False)  # news, status_change, mission_update, launch, anomaly
    title = Column(String(500))
    content = Column(Text)
    summary = Column(Text)

    # 来源追踪
    source_id = Column(String(50), ForeignKey("sources.id"))
    source_url = Column(Text)
    source_name = Column(String(100))

    # LLM 提取的结构化信息
    extracted_data = Column(JSONB)
    confidence_score = Column(Float, default=0.5)

    # 人工复核
    review_status = Column(String(20), default='pending')  # pending, verified, rejected, flagged
    reviewed_by = Column(String(100))
    reviewed_at = Column(DateTime(timezone=True))
    review_notes = Column(Text)

    # 时间
    event_date = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    # 去重
    content_hash = Column(String(64), unique=True)

    # 关系
    satellite = relationship("Satellite", back_populates="events")
    source = relationship("Source", back_populates="events")
    reviews = relationship("EventReview", back_populates="event")


class EventReview(Base):
    """复核历史表"""
    __tablename__ = "event_reviews"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_id = Column(UUID(as_uuid=True), ForeignKey("satellite_events.id", ondelete="CASCADE"), nullable=False)
    reviewer = Column(String(100), nullable=False)
    action = Column(String(20), nullable=False)  # verify, reject, flag, unflag
    previous_status = Column(String(20))
    new_status = Column(String(20))
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    # 关系
    event = relationship("SatelliteEvent", back_populates="reviews")


class CollectionJob(Base):
    """采集任务表"""
    __tablename__ = "collection_jobs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id = Column(String(50), ForeignKey("sources.id"))
    job_type = Column(String(50), nullable=False)  # tle_update, news_scrape, ai_search, browser_scrape

    # 状态
    status = Column(String(20), default='pending')  # pending, running, completed, failed
    started_at = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))

    # 统计
    items_processed = Column(String, default=0)
    items_added = Column(String, default=0)
    items_updated = Column(String, default=0)
    items_skipped = Column(String, default=0)

    # 错误信息
    error_message = Column(Text)
    error_details = Column(JSONB)

    # 配置
    config = Column(JSONB)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
