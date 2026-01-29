"""事件 API 路由"""
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import SatelliteEvent, EventReview, Satellite, Source
from ..schemas import (
    EventCreate, EventResponse, EventListResponse,
    ReviewAction, ReviewResponse,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=EventListResponse)
async def list_events(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    satellite_id: Optional[UUID] = None,
    event_type: Optional[str] = None,
    review_status: Optional[str] = None,
    source_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """获取事件列表"""
    query = select(SatelliteEvent)

    if satellite_id:
        query = query.where(SatelliteEvent.satellite_id == satellite_id)

    if event_type:
        query = query.where(SatelliteEvent.event_type == event_type)

    if review_status:
        query = query.where(SatelliteEvent.review_status == review_status)

    if source_id:
        query = query.where(SatelliteEvent.source_id == source_id)

    # 计算总数
    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    # 分页
    offset = (page - 1) * page_size
    query = query.order_by(SatelliteEvent.created_at.desc()).offset(offset).limit(page_size)

    result = await db.execute(query)
    events = result.scalars().all()

    # 丰富响应数据
    items = []
    for event in events:
        event_dict = EventResponse.model_validate(event).model_dump()

        # 获取关联的卫星信息
        if event.satellite_id:
            sat_result = await db.execute(
                select(Satellite).where(Satellite.id == event.satellite_id)
            )
            sat = sat_result.scalar_one_or_none()
            if sat:
                event_dict["satellite_name"] = sat.name
                event_dict["norad_id"] = sat.norad_id

        # 获取关联的信源信息
        if event.source_id:
            src_result = await db.execute(
                select(Source).where(Source.id == event.source_id)
            )
            src = src_result.scalar_one_or_none()
            if src:
                event_dict["source_display_name"] = src.name
                event_dict["source_reliability"] = src.reliability

        items.append(EventResponse(**event_dict))

    return EventListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/pending", response_model=List[EventResponse])
async def list_pending_events(
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """获取待复核事件列表"""
    query = (
        select(SatelliteEvent)
        .where(SatelliteEvent.review_status == 'pending')
        .order_by(SatelliteEvent.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(query)
    events = result.scalars().all()
    return [EventResponse.model_validate(e) for e in events]


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """获取单个事件详情"""
    query = select(SatelliteEvent).where(SatelliteEvent.id == event_id)
    result = await db.execute(query)
    event = result.scalar_one_or_none()

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    return EventResponse.model_validate(event)


@router.get("/satellite/{satellite_id}", response_model=List[EventResponse])
async def get_satellite_events(
    satellite_id: UUID,
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """获取指定卫星的事件列表"""
    query = (
        select(SatelliteEvent)
        .where(SatelliteEvent.satellite_id == satellite_id)
        .order_by(SatelliteEvent.event_date.desc().nullslast(), SatelliteEvent.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(query)
    events = result.scalars().all()
    return [EventResponse.model_validate(e) for e in events]


@router.post("", response_model=EventResponse)
async def create_event(
    data: EventCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建事件"""
    # 检查内容哈希是否已存在（去重）
    if data.content_hash:
        existing = await db.execute(
            select(SatelliteEvent).where(SatelliteEvent.content_hash == data.content_hash)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Duplicate event detected")

    event = SatelliteEvent(**data.model_dump())
    db.add(event)
    await db.commit()
    await db.refresh(event)

    return EventResponse.model_validate(event)


@router.post("/{event_id}/review", response_model=ReviewResponse)
async def review_event(
    event_id: UUID,
    data: ReviewAction,
    db: AsyncSession = Depends(get_db),
):
    """复核事件"""
    query = select(SatelliteEvent).where(SatelliteEvent.id == event_id)
    result = await db.execute(query)
    event = result.scalar_one_or_none()

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # 确定新状态
    status_map = {
        'verify': 'verified',
        'reject': 'rejected',
        'flag': 'flagged',
        'unflag': 'pending',
    }
    new_status = status_map.get(data.action)
    if not new_status:
        raise HTTPException(status_code=400, detail=f"Invalid action: {data.action}")

    previous_status = event.review_status

    # 更新事件状态
    event.review_status = new_status
    event.reviewed_by = data.reviewer
    event.reviewed_at = datetime.utcnow()
    event.review_notes = data.notes

    # 创建复核记录
    review = EventReview(
        event_id=event_id,
        reviewer=data.reviewer,
        action=data.action,
        previous_status=previous_status,
        new_status=new_status,
        notes=data.notes,
    )
    db.add(review)

    await db.commit()
    await db.refresh(review)

    return ReviewResponse.model_validate(review)


@router.get("/{event_id}/reviews", response_model=List[ReviewResponse])
async def get_event_reviews(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """获取事件的复核历史"""
    query = (
        select(EventReview)
        .where(EventReview.event_id == event_id)
        .order_by(EventReview.created_at.desc())
    )
    result = await db.execute(query)
    reviews = result.scalars().all()
    return [ReviewResponse.model_validate(r) for r in reviews]
