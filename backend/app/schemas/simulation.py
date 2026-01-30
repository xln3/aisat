"""变轨模拟相关 Pydantic schemas"""
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from enum import Enum


class ThrustDirection(str, Enum):
    """推力方向"""
    PROGRADE = "prograde"      # 沿速度方向（加速）
    RETROGRADE = "retrograde"  # 逆速度方向（减速）
    RADIAL_IN = "radial_in"    # 向地心方向
    RADIAL_OUT = "radial_out"  # 背离地心方向
    NORMAL = "normal"          # 轨道面法向


class RiskLevel(str, Enum):
    """碰撞风险等级"""
    CRITICAL = "critical"  # < 1 km
    WARNING = "warning"    # 1-10 km
    SAFE = "safe"          # > 10 km


class TrajectoryPoint(BaseModel):
    """轨道轨迹点"""
    time: datetime
    position_km: List[float] = Field(..., min_length=3, max_length=3)  # [x, y, z] ECI
    velocity_km_s: List[float] = Field(..., min_length=3, max_length=3)  # [vx, vy, vz]
    latitude: float
    longitude: float
    altitude_km: float


class OrbitalElements(BaseModel):
    """开普勒轨道根数"""
    semi_major_axis_km: float
    eccentricity: float
    inclination_deg: float
    raan_deg: float  # 升交点赤经
    arg_perigee_deg: float  # 近地点幅角
    true_anomaly_deg: float  # 真近点角
    period_minutes: float
    apogee_km: float
    perigee_km: float


# ===== 变轨模拟 =====

class ManeuverRequest(BaseModel):
    """变轨模拟请求"""
    norad_id: int
    thrust_direction: ThrustDirection
    acceleration_ms2: float = Field(..., gt=0, le=10, description="加速度 m/s²")
    burn_duration_s: float = Field(..., gt=0, le=3600, description="燃烧时间 s")
    start_time: Optional[datetime] = None  # 默认当前时间


class ManeuverResponse(BaseModel):
    """变轨模拟响应"""
    norad_id: int
    original_trajectory: List[TrajectoryPoint]
    new_trajectory: List[TrajectoryPoint]
    orbital_elements_before: OrbitalElements
    orbital_elements_after: OrbitalElements
    delta_v_ms: float  # 总速度变化 m/s
    burn_start: datetime
    burn_end: datetime


# ===== 碰撞检测 =====

class CollisionCheckRequest(BaseModel):
    """碰撞检测请求"""
    primary_norad_id: int
    trajectory_points: List[TrajectoryPoint]
    check_window_hours: float = Field(24.0, gt=0, le=168, description="检测时间窗口")
    altitude_filter_km: float = Field(200.0, description="高度筛选范围 ±km")


class CollisionPrediction(BaseModel):
    """碰撞预测结果"""
    secondary_norad_id: int
    secondary_name: str
    tca: datetime  # Time of Closest Approach
    miss_distance_km: float
    relative_velocity_km_s: float
    risk_level: RiskLevel
    primary_position_km: List[float]
    secondary_position_km: List[float]


class CollisionCheckResponse(BaseModel):
    """碰撞检测响应"""
    primary_norad_id: int
    check_window_hours: float
    collisions: List[CollisionPrediction]
    total_checked: int  # 检查的卫星数量


# ===== 避让机动 =====

class AvoidanceRequest(BaseModel):
    """避让机动请求"""
    primary_norad_id: int
    collision: CollisionPrediction
    safety_margin_km: float = Field(10.0, gt=0, description="安全距离阈值")


class AvoidanceManeuver(BaseModel):
    """避让机动方案"""
    burn_epoch: datetime  # 机动时刻
    delta_v_ms: float  # 速度变化
    direction: ThrustDirection
    original_miss_distance_km: float
    new_miss_distance_km: float
    lead_time_minutes: float  # TCA前多久执行


class AvoidanceResponse(BaseModel):
    """避让机动响应"""
    primary_norad_id: int
    avoidance: AvoidanceManeuver
    new_trajectory: List[TrajectoryPoint]
    collision_avoided: bool
