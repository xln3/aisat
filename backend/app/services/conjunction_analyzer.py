"""碰撞检测与避让服务"""
from datetime import datetime, timedelta
from typing import List, Optional, Tuple
import numpy as np
from skyfield.api import load, EarthSatellite

from ..schemas.simulation import (
    ThrustDirection, RiskLevel, TrajectoryPoint,
    CollisionPrediction, CollisionCheckRequest, CollisionCheckResponse,
    AvoidanceRequest, AvoidanceResponse, AvoidanceManeuver
)
from .maneuver_simulator import maneuver_simulator, MU_EARTH, EARTH_RADIUS


# 碰撞风险阈值
CRITICAL_DISTANCE_KM = 1.0
WARNING_DISTANCE_KM = 10.0


class ConjunctionAnalyzer:
    """碰撞分析器"""

    def __init__(self):
        self.ts = load.timescale()

    def check_collisions(
        self,
        primary_trajectory: List[TrajectoryPoint],
        candidate_satellites: List[dict],
        request: CollisionCheckRequest,
    ) -> CollisionCheckResponse:
        """检测轨道碰撞风险

        Args:
            primary_trajectory: 主卫星轨迹
            candidate_satellites: 候选卫星列表 [{norad_id, name, tle_line1, tle_line2, altitude_km}]
            request: 检测请求参数

        Returns:
            碰撞检测结果
        """
        collisions = []

        # 预处理主轨迹：建立时间-位置索引
        trajectory_index = self._build_trajectory_index(primary_trajectory)

        for sat_data in candidate_satellites:
            # 按高度带过滤
            if not self._altitude_filter(
                primary_trajectory, sat_data.get("altitude_km", 500),
                request.altitude_filter_km
            ):
                continue

            # 检测与该卫星的碰撞
            collision = self._check_single_conjunction(
                trajectory_index,
                sat_data,
                request,
            )

            if collision:
                collisions.append(collision)

        # 按风险等级和距离排序
        collisions.sort(key=lambda c: (
            0 if c.risk_level == RiskLevel.CRITICAL else (
                1 if c.risk_level == RiskLevel.WARNING else 2
            ),
            c.miss_distance_km
        ))

        return CollisionCheckResponse(
            primary_norad_id=request.primary_norad_id,
            check_window_hours=request.check_window_hours,
            collisions=collisions,
            total_checked=len(candidate_satellites),
        )

    def _build_trajectory_index(
        self,
        trajectory: List[TrajectoryPoint],
    ) -> dict:
        """建立轨迹时间索引"""
        return {
            point.time: np.array(point.position_km)
            for point in trajectory
        }

    def _altitude_filter(
        self,
        trajectory: List[TrajectoryPoint],
        candidate_altitude: float,
        filter_range: float,
    ) -> bool:
        """高度带过滤"""
        altitudes = [p.altitude_km for p in trajectory]
        min_alt = min(altitudes) - filter_range
        max_alt = max(altitudes) + filter_range
        return min_alt <= candidate_altitude <= max_alt

    def _check_single_conjunction(
        self,
        trajectory_index: dict,
        sat_data: dict,
        request: CollisionCheckRequest,
    ) -> Optional[CollisionPrediction]:
        """检测与单颗卫星的碰撞

        使用两阶段方法:
        1. 粗扫描：1分钟间隔找局部最小值
        2. 精确TCA：二分搜索
        """
        try:
            sat = EarthSatellite(
                sat_data["tle_line1"],
                sat_data["tle_line2"],
                sat_data["name"],
                self.ts
            )
        except Exception:
            return None

        times = sorted(trajectory_index.keys())
        if not times:
            return None

        # 粗扫描
        min_distance = float('inf')
        min_time = None
        min_primary_pos = None
        min_secondary_pos = None

        for t in times:
            primary_pos = trajectory_index[t]
            skyfield_t = self._datetime_to_skyfield(t)

            try:
                secondary_geocentric = sat.at(skyfield_t)
                secondary_pos = np.array(secondary_geocentric.position.km)
            except Exception:
                continue

            distance = np.linalg.norm(primary_pos - secondary_pos)

            if distance < min_distance:
                min_distance = distance
                min_time = t
                min_primary_pos = primary_pos
                min_secondary_pos = secondary_pos

        if min_time is None:
            return None

        # 只有足够接近时才精确计算
        if min_distance > 1000:  # 超过1000km不关心
            return None

        # 精确TCA搜索（在局部最小值附近二分）
        tca, tca_distance, tca_primary, tca_secondary = self._refine_tca(
            sat, trajectory_index, min_time
        )

        # 计算相对速度
        relative_velocity = self._estimate_relative_velocity(
            sat, trajectory_index, tca
        )

        # 风险评级
        risk_level = self._assess_risk(tca_distance)

        # 只返回有警告意义的碰撞
        if risk_level == RiskLevel.SAFE and tca_distance > 50:
            return None

        return CollisionPrediction(
            secondary_norad_id=sat_data["norad_id"],
            secondary_name=sat_data["name"],
            tca=tca,
            miss_distance_km=tca_distance,
            relative_velocity_km_s=relative_velocity,
            risk_level=risk_level,
            primary_position_km=list(tca_primary),
            secondary_position_km=list(tca_secondary),
        )

    def _refine_tca(
        self,
        sat: EarthSatellite,
        trajectory_index: dict,
        approx_time: datetime,
        search_window_s: float = 120,
        tolerance_s: float = 1,
    ) -> Tuple[datetime, float, np.ndarray, np.ndarray]:
        """精确TCA二分搜索"""
        times = sorted(trajectory_index.keys())
        idx = times.index(approx_time)

        # 确定搜索范围
        start_idx = max(0, idx - 2)
        end_idx = min(len(times) - 1, idx + 2)

        best_time = approx_time
        best_distance = float('inf')
        best_primary = trajectory_index[approx_time]
        best_secondary = None

        # 在范围内细化搜索
        start_time = times[start_idx]
        end_time = times[end_idx]

        # 使用更细的步长搜索
        current = start_time
        step = timedelta(seconds=tolerance_s)

        while current <= end_time:
            # 插值获取主卫星位置
            primary_pos = self._interpolate_position(trajectory_index, current)
            if primary_pos is None:
                current += step
                continue

            # 计算次卫星位置
            try:
                skyfield_t = self._datetime_to_skyfield(current)
                secondary_pos = np.array(sat.at(skyfield_t).position.km)
            except Exception:
                current += step
                continue

            distance = np.linalg.norm(primary_pos - secondary_pos)

            if distance < best_distance:
                best_distance = distance
                best_time = current
                best_primary = primary_pos
                best_secondary = secondary_pos

            current += step

        if best_secondary is None:
            best_secondary = np.zeros(3)

        return best_time, best_distance, best_primary, best_secondary

    def _interpolate_position(
        self,
        trajectory_index: dict,
        target_time: datetime,
    ) -> Optional[np.ndarray]:
        """线性插值获取位置"""
        times = sorted(trajectory_index.keys())

        # 找到两侧的时间点
        for i, t in enumerate(times):
            if t >= target_time:
                if i == 0:
                    return trajectory_index[t]
                t1 = times[i - 1]
                t2 = t
                break
        else:
            return trajectory_index[times[-1]]

        # 线性插值
        p1 = trajectory_index[t1]
        p2 = trajectory_index[t2]
        dt_total = (t2 - t1).total_seconds()
        dt = (target_time - t1).total_seconds()

        if dt_total == 0:
            return p1

        alpha = dt / dt_total
        return p1 + alpha * (p2 - p1)

    def _estimate_relative_velocity(
        self,
        sat: EarthSatellite,
        trajectory_index: dict,
        tca: datetime,
    ) -> float:
        """估算TCA时的相对速度"""
        dt = timedelta(seconds=1)

        # 主卫星速度估算
        p1 = self._interpolate_position(trajectory_index, tca - dt)
        p2 = self._interpolate_position(trajectory_index, tca + dt)

        if p1 is None or p2 is None:
            return 0

        primary_vel = (p2 - p1) / 2  # km/s

        # 次卫星速度
        try:
            t = self._datetime_to_skyfield(tca)
            secondary_vel = np.array(sat.at(t).velocity.km_per_s)
        except Exception:
            return np.linalg.norm(primary_vel)

        relative_vel = primary_vel - secondary_vel
        return np.linalg.norm(relative_vel)

    def _assess_risk(self, distance_km: float) -> RiskLevel:
        """评估碰撞风险等级"""
        if distance_km < CRITICAL_DISTANCE_KM:
            return RiskLevel.CRITICAL
        elif distance_km < WARNING_DISTANCE_KM:
            return RiskLevel.WARNING
        else:
            return RiskLevel.SAFE

    def generate_avoidance(
        self,
        tle_line1: str,
        tle_line2: str,
        name: str,
        request: AvoidanceRequest,
    ) -> AvoidanceResponse:
        """生成避让机动方案

        策略：在TCA前施加沿轨推力，增大miss distance

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行
            name: 卫星名称
            request: 避让请求

        Returns:
            避让方案
        """
        collision = request.collision
        tca = collision.tca

        # 计算机动时刻：TCA前30分钟
        lead_time_minutes = 30.0
        burn_epoch = tca - timedelta(minutes=lead_time_minutes)

        # 估算需要的 delta-v
        # 简化模型：沿轨速度变化 -> 沿轨位置偏移
        # delta_x ≈ delta_v * t (线性近似)
        # 目标：增加 miss_distance 到 safety_margin
        target_offset_km = request.safety_margin_km - collision.miss_distance_km
        if target_offset_km < 1:
            target_offset_km = 5  # 至少偏移5km

        # delta_v 估算 (保守估计)
        time_to_tca_s = lead_time_minutes * 60
        delta_v_km_s = target_offset_km / time_to_tca_s
        delta_v_ms = delta_v_km_s * 1000

        # 限制 delta-v 范围
        delta_v_ms = min(max(delta_v_ms, 0.1), 10.0)  # 0.1 - 10 m/s

        # 使用 prograde 推力
        direction = ThrustDirection.PROGRADE

        # 简化：假设1秒推力实现目标 delta-v
        from ..schemas.simulation import ManeuverRequest
        maneuver_req = ManeuverRequest(
            norad_id=request.primary_norad_id,
            thrust_direction=direction,
            acceleration_ms2=delta_v_ms,  # 1秒达到目标速度
            burn_duration_s=1.0,
            start_time=burn_epoch,
        )

        # 执行变轨模拟
        result = maneuver_simulator.simulate_maneuver(
            tle_line1, tle_line2, name, maneuver_req
        )

        # 估算新的 miss distance（简化）
        new_miss_distance = collision.miss_distance_km + target_offset_km

        avoidance = AvoidanceManeuver(
            burn_epoch=burn_epoch,
            delta_v_ms=delta_v_ms,
            direction=direction,
            original_miss_distance_km=collision.miss_distance_km,
            new_miss_distance_km=new_miss_distance,
            lead_time_minutes=lead_time_minutes,
        )

        return AvoidanceResponse(
            primary_norad_id=request.primary_norad_id,
            avoidance=avoidance,
            new_trajectory=result.new_trajectory,
            collision_avoided=new_miss_distance >= request.safety_margin_km,
        )

    def _datetime_to_skyfield(self, dt: datetime):
        """datetime 转 Skyfield Time"""
        return self.ts.utc(
            dt.year, dt.month, dt.day,
            dt.hour, dt.minute, dt.second + dt.microsecond / 1e6
        )


# 全局实例
conjunction_analyzer = ConjunctionAnalyzer()
