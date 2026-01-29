"""卫星 API 路由"""
from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Satellite, Constellation
from ..schemas import (
    SatelliteCreate, SatelliteUpdate, SatelliteResponse,
    SatelliteListResponse, ConstellationResponse,
)

router = APIRouter(prefix="/satellites", tags=["satellites"])


@router.get("", response_model=SatelliteListResponse)
async def list_satellites(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=15000),
    search: Optional[str] = None,
    constellation: Optional[str] = None,
    is_special: Optional[bool] = None,
    status: Optional[str] = None,
    country_code: Optional[str] = None,
    satellite_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """获取卫星列表，支持分页和筛选"""
    query = select(Satellite)

    # 筛选条件
    if search:
        search_filter = or_(
            Satellite.name.ilike(f"%{search}%"),
            Satellite.norad_id.cast(str).like(f"%{search}%"),
            Satellite.operator.ilike(f"%{search}%"),
        )
        query = query.where(search_filter)

    if constellation:
        query = query.where(Satellite.constellation == constellation)

    if is_special is not None:
        query = query.where(Satellite.is_special == is_special)

    if status:
        query = query.where(Satellite.status == status)

    if country_code:
        query = query.where(Satellite.country_code == country_code)

    if satellite_type:
        query = query.where(Satellite.satellite_type == satellite_type)

    # 计算总数
    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    # 分页
    offset = (page - 1) * page_size
    query = query.order_by(Satellite.updated_at.desc()).offset(offset).limit(page_size)

    result = await db.execute(query)
    satellites = result.scalars().all()

    return SatelliteListResponse(
        items=[SatelliteResponse.model_validate(s) for s in satellites],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/special", response_model=List[SatelliteResponse])
async def list_special_satellites(
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """获取特种卫星列表"""
    query = (
        select(Satellite)
        .where(Satellite.is_special == True)
        .order_by(Satellite.updated_at.desc())
        .limit(limit)
    )
    result = await db.execute(query)
    satellites = result.scalars().all()
    return [SatelliteResponse.model_validate(s) for s in satellites]


@router.get("/constellations", response_model=List[ConstellationResponse])
async def list_constellations(
    db: AsyncSession = Depends(get_db),
):
    """获取星座列表"""
    query = select(Constellation).order_by(Constellation.name)
    result = await db.execute(query)
    constellations = result.scalars().all()
    return [ConstellationResponse.model_validate(c) for c in constellations]


@router.get("/{satellite_id}", response_model=SatelliteResponse)
async def get_satellite(
    satellite_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """获取单颗卫星详情"""
    query = select(Satellite).where(Satellite.id == satellite_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    return SatelliteResponse.model_validate(satellite)


@router.get("/norad/{norad_id}", response_model=SatelliteResponse)
async def get_satellite_by_norad(
    norad_id: int,
    db: AsyncSession = Depends(get_db),
):
    """通过 NORAD ID 获取卫星"""
    query = select(Satellite).where(Satellite.norad_id == norad_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    return SatelliteResponse.model_validate(satellite)


@router.post("", response_model=SatelliteResponse)
async def create_satellite(
    data: SatelliteCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建卫星"""
    # 检查 NORAD ID 是否已存在
    existing = await db.execute(
        select(Satellite).where(Satellite.norad_id == data.norad_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Satellite with this NORAD ID already exists")

    satellite = Satellite(**data.model_dump())
    db.add(satellite)
    await db.commit()
    await db.refresh(satellite)

    return SatelliteResponse.model_validate(satellite)


@router.patch("/{satellite_id}", response_model=SatelliteResponse)
async def update_satellite(
    satellite_id: UUID,
    data: SatelliteUpdate,
    db: AsyncSession = Depends(get_db),
):
    """更新卫星"""
    query = select(Satellite).where(Satellite.id == satellite_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    # 更新非空字段
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(satellite, key, value)

    await db.commit()
    await db.refresh(satellite)

    return SatelliteResponse.model_validate(satellite)


@router.delete("/{satellite_id}")
async def delete_satellite(
    satellite_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """删除卫星"""
    query = select(Satellite).where(Satellite.id == satellite_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    await db.delete(satellite)
    await db.commit()

    return {"status": "ok", "message": "Satellite deleted"}
