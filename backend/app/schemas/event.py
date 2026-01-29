"""事件相关 Pydantic schemas"""
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict
from uuid import UUID


class SourceResponse(BaseModel):
    """信源响应"""
    id: str
    name: str
    type: str
    url: Optional[str] = None
    reliability: str
    description: Optional[str] = None
    update_frequency: Optional[str] = None
    requires_auth: bool = False
    is_active: bool = True

    model_config = ConfigDict(from_attributes=True)


class EventBase(BaseModel):
    """事件基础字段"""
    event_type: str
    title: Optional[str] = None
    content: Optional[str] = None
    summary: Optional[str] = None
    source_url: Optional[str] = None
    source_name: Optional[str] = None
    event_date: Optional[datetime] = None


class EventCreate(EventBase):
    """创建事件请求"""
    satellite_id: Optional[UUID] = None
    source_id: Optional[str] = None
    extracted_data: Optional[dict] = None
    confidence_score: float = 0.5
    content_hash: Optional[str] = None


class EventResponse(EventBase):
    """事件响应"""
    id: UUID
    satellite_id: Optional[UUID] = None
    source_id: Optional[str] = None
    extracted_data: Optional[dict] = None
    confidence_score: float
    review_status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    review_notes: Optional[str] = None
    created_at: datetime

    # 关联数据
    satellite_name: Optional[str] = None
    norad_id: Optional[int] = None
    source_display_name: Optional[str] = None
    source_reliability: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class EventListResponse(BaseModel):
    """事件列表响应"""
    items: List[EventResponse]
    total: int
    page: int
    page_size: int


class ReviewAction(BaseModel):
    """复核操作请求"""
    action: str  # verify, reject, flag, unflag
    notes: Optional[str] = None
    reviewer: str


class ReviewResponse(BaseModel):
    """复核记录响应"""
    id: UUID
    event_id: UUID
    reviewer: str
    action: str
    previous_status: Optional[str] = None
    new_status: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CollectionJobResponse(BaseModel):
    """采集任务响应"""
    id: UUID
    source_id: Optional[str] = None
    job_type: str
    status: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    items_processed: int = 0
    items_added: int = 0
    items_updated: int = 0
    items_skipped: int = 0
    error_message: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StatsResponse(BaseModel):
    """统计数据响应"""
    total_satellites: int
    special_satellites: int
    active_satellites: int
    total_events: int
    pending_reviews: int
    verified_events: int
    sources_count: int
