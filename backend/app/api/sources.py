"""信源 API 路由"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Source, Satellite, SatelliteEvent
from ..schemas import SourceResponse, StatsResponse

router = APIRouter(prefix="/sources", tags=["sources"])


@router.get("", response_model=List[SourceResponse])
async def list_sources(
    db: AsyncSession = Depends(get_db),
):
    """获取所有信源列表"""
    query = select(Source).where(Source.is_active == True).order_by(Source.name)
    result = await db.execute(query)
    sources = result.scalars().all()
    return [SourceResponse.model_validate(s) for s in sources]


@router.get("/by-type/{source_type}", response_model=List[SourceResponse])
async def list_sources_by_type(
    source_type: str,
    db: AsyncSession = Depends(get_db),
):
    """按类型获取信源"""
    query = (
        select(Source)
        .where(Source.type == source_type)
        .where(Source.is_active == True)
        .order_by(Source.name)
    )
    result = await db.execute(query)
    sources = result.scalars().all()
    return [SourceResponse.model_validate(s) for s in sources]


@router.get("/by-reliability/{reliability}", response_model=List[SourceResponse])
async def list_sources_by_reliability(
    reliability: str,
    db: AsyncSession = Depends(get_db),
):
    """按可信度获取信源"""
    query = (
        select(Source)
        .where(Source.reliability == reliability)
        .where(Source.is_active == True)
        .order_by(Source.name)
    )
    result = await db.execute(query)
    sources = result.scalars().all()
    return [SourceResponse.model_validate(s) for s in sources]


@router.get("/{source_id}", response_model=SourceResponse)
async def get_source(
    source_id: str,
    db: AsyncSession = Depends(get_db),
):
    """获取单个信源详情"""
    query = select(Source).where(Source.id == source_id)
    result = await db.execute(query)
    source = result.scalar_one_or_none()

    if not source:
        raise HTTPException(status_code=404, detail="Source not found")

    return SourceResponse.model_validate(source)


@router.get("/stats/summary", response_model=StatsResponse)
async def get_stats(
    db: AsyncSession = Depends(get_db),
):
    """获取系统统计数据"""
    # 卫星统计
    total_satellites = (await db.execute(
        select(func.count()).select_from(Satellite)
    )).scalar() or 0

    special_satellites = (await db.execute(
        select(func.count()).select_from(Satellite).where(Satellite.is_special == True)
    )).scalar() or 0

    active_satellites = (await db.execute(
        select(func.count()).select_from(Satellite).where(Satellite.status == 'active')
    )).scalar() or 0

    # 事件统计
    total_events = (await db.execute(
        select(func.count()).select_from(SatelliteEvent)
    )).scalar() or 0

    pending_reviews = (await db.execute(
        select(func.count()).select_from(SatelliteEvent)
        .where(SatelliteEvent.review_status == 'pending')
    )).scalar() or 0

    verified_events = (await db.execute(
        select(func.count()).select_from(SatelliteEvent)
        .where(SatelliteEvent.review_status == 'verified')
    )).scalar() or 0

    # 信源统计
    sources_count = (await db.execute(
        select(func.count()).select_from(Source).where(Source.is_active == True)
    )).scalar() or 0

    return StatsResponse(
        total_satellites=total_satellites,
        special_satellites=special_satellites,
        active_satellites=active_satellites,
        total_events=total_events,
        pending_reviews=pending_reviews,
        verified_events=verified_events,
        sources_count=sources_count,
    )
