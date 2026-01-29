"""卫星位置 API 路由"""
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Satellite
from ..schemas import SatellitePosition, SatelliteBatchPositions
from ..services.orbit_calculator import orbit_calculator

router = APIRouter(prefix="/positions", tags=["positions"])


@router.get("/batch", response_model=SatelliteBatchPositions)
async def get_batch_positions(
    constellation: Optional[str] = None,
    is_special: Optional[bool] = None,
    limit: int = Query(500, ge=1, le=10000),
    db: AsyncSession = Depends(get_db),
):
    """批量获取卫星当前位置"""
    query = select(Satellite).where(
        Satellite.tle_line1.isnot(None),
        Satellite.tle_line1 != '',
        Satellite.tle_line2.isnot(None),
        Satellite.tle_line2 != '',
        Satellite.status == 'active',
    )

    if constellation:
        query = query.where(Satellite.constellation == constellation)

    if is_special is not None:
        query = query.where(Satellite.is_special == is_special)

    query = query.limit(limit)
    result = await db.execute(query)
    satellites = result.scalars().all()

    # 准备批量计算数据
    sat_data = [
        {
            "norad_id": s.norad_id,
            "name": s.name,
            "tle_line1": s.tle_line1,
            "tle_line2": s.tle_line2,
        }
        for s in satellites
    ]

    now = datetime.utcnow()
    positions = orbit_calculator.batch_positions(sat_data, now)

    return SatelliteBatchPositions(
        timestamp=now,
        positions=[SatellitePosition(**p) for p in positions],
    )


@router.get("/special", response_model=SatelliteBatchPositions)
async def get_special_positions(
    db: AsyncSession = Depends(get_db),
):
    """获取所有特种卫星的当前位置"""
    query = select(Satellite).where(
        Satellite.is_special == True,
        Satellite.tle_line1.isnot(None),
        Satellite.tle_line2.isnot(None),
    )
    result = await db.execute(query)
    satellites = result.scalars().all()

    sat_data = [
        {
            "norad_id": s.norad_id,
            "name": s.name,
            "tle_line1": s.tle_line1,
            "tle_line2": s.tle_line2,
        }
        for s in satellites
    ]

    now = datetime.utcnow()
    positions = orbit_calculator.batch_positions(sat_data, now)

    return SatelliteBatchPositions(
        timestamp=now,
        positions=[SatellitePosition(**p) for p in positions],
    )


@router.get("/{norad_id}", response_model=SatellitePosition)
async def get_satellite_position(
    norad_id: int,
    db: AsyncSession = Depends(get_db),
):
    """获取单颗卫星的当前位置"""
    query = select(Satellite).where(Satellite.norad_id == norad_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    if not satellite.tle_line1 or not satellite.tle_line2:
        raise HTTPException(status_code=400, detail="Satellite has no TLE data")

    pos = orbit_calculator.get_position(
        satellite.tle_line1,
        satellite.tle_line2,
        satellite.name,
    )

    return SatellitePosition(norad_id=norad_id, **pos)


@router.get("/{norad_id}/orbit")
async def get_satellite_orbit(
    norad_id: int,
    periods: float = Query(1.5, ge=0.5, le=5),
    points: int = Query(100, ge=20, le=500),
    db: AsyncSession = Depends(get_db),
):
    """获取卫星轨道路径（用于轨迹渲染）"""
    query = select(Satellite).where(Satellite.norad_id == norad_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    if not satellite.tle_line1 or not satellite.tle_line2:
        raise HTTPException(status_code=400, detail="Satellite has no TLE data")

    path = orbit_calculator.get_orbit_path(
        satellite.tle_line1,
        satellite.tle_line2,
        satellite.name,
        periods=periods,
        points=points,
    )

    # 获取轨道参数
    params = orbit_calculator.get_orbital_parameters(
        satellite.tle_line1,
        satellite.tle_line2,
    )

    return {
        "norad_id": norad_id,
        "name": satellite.name,
        "orbital_parameters": params,
        "path": path,
    }
