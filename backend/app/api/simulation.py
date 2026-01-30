"""变轨模拟 API 路由"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Satellite
from ..schemas.simulation import (
    ManeuverRequest, ManeuverResponse,
    CollisionCheckRequest, CollisionCheckResponse,
    AvoidanceRequest, AvoidanceResponse,
)
from ..services.maneuver_simulator import maneuver_simulator
from ..services.conjunction_analyzer import conjunction_analyzer
from ..services.orbit_calculator import orbit_calculator

router = APIRouter(prefix="/simulation", tags=["simulation"])


@router.post("/maneuver", response_model=ManeuverResponse)
async def simulate_maneuver(
    request: ManeuverRequest,
    db: AsyncSession = Depends(get_db),
):
    """模拟卫星变轨

    计算连续推力作用下的新轨道，返回变轨前后的轨道轨迹和参数。
    """
    # 获取卫星 TLE
    query = select(Satellite).where(Satellite.norad_id == request.norad_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    if not satellite.tle_line1 or not satellite.tle_line2:
        raise HTTPException(status_code=400, detail="Satellite has no TLE data")

    try:
        response = maneuver_simulator.simulate_maneuver(
            satellite.tle_line1,
            satellite.tle_line2,
            satellite.name,
            request,
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Simulation error: {str(e)}")


@router.post("/collision-check", response_model=CollisionCheckResponse)
async def check_collisions(
    request: CollisionCheckRequest,
    db: AsyncSession = Depends(get_db),
):
    """检测变轨后的碰撞风险

    分析新轨道与其他卫星的潜在碰撞。
    """
    # 获取主卫星信息
    query = select(Satellite).where(Satellite.norad_id == request.primary_norad_id)
    result = await db.execute(query)
    primary = result.scalar_one_or_none()

    if not primary:
        raise HTTPException(status_code=404, detail="Primary satellite not found")

    # 获取候选卫星（高度带过滤）
    # 先计算主轨道高度范围
    altitudes = [p.altitude_km for p in request.trajectory_points]
    min_alt = min(altitudes) - request.altitude_filter_km
    max_alt = max(altitudes) + request.altitude_filter_km

    # 查询在高度带内的卫星
    candidate_query = (
        select(Satellite)
        .where(Satellite.norad_id != request.primary_norad_id)
        .where(Satellite.tle_line1.isnot(None))
        .where(Satellite.tle_line2.isnot(None))
        .limit(500)  # 限制数量避免性能问题
    )
    result = await db.execute(candidate_query)
    candidates = result.scalars().all()

    # 准备候选卫星数据
    candidate_data = []
    for sat in candidates:
        try:
            params = orbit_calculator.get_orbital_parameters(
                sat.tle_line1, sat.tle_line2
            )
            avg_alt = (params["apogee_km"] + params["perigee_km"]) / 2

            # 高度带过滤
            if min_alt <= avg_alt <= max_alt:
                candidate_data.append({
                    "norad_id": sat.norad_id,
                    "name": sat.name,
                    "tle_line1": sat.tle_line1,
                    "tle_line2": sat.tle_line2,
                    "altitude_km": avg_alt,
                })
        except Exception:
            continue

    try:
        response = conjunction_analyzer.check_collisions(
            request.trajectory_points,
            candidate_data,
            request,
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Collision check error: {str(e)}")


@router.post("/avoidance", response_model=AvoidanceResponse)
async def generate_avoidance(
    request: AvoidanceRequest,
    db: AsyncSession = Depends(get_db),
):
    """生成避让机动方案

    计算最小 delta-v 的避碰机动。
    """
    # 获取卫星 TLE
    query = select(Satellite).where(Satellite.norad_id == request.primary_norad_id)
    result = await db.execute(query)
    satellite = result.scalar_one_or_none()

    if not satellite:
        raise HTTPException(status_code=404, detail="Satellite not found")

    if not satellite.tle_line1 or not satellite.tle_line2:
        raise HTTPException(status_code=400, detail="Satellite has no TLE data")

    try:
        response = conjunction_analyzer.generate_avoidance(
            satellite.tle_line1,
            satellite.tle_line2,
            satellite.name,
            request,
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Avoidance calculation error: {str(e)}")
