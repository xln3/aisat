/**
 * 变轨模拟相关类型定义
 */

export type ThrustDirection =
  | 'prograde'      // 沿速度方向（加速）
  | 'retrograde'    // 逆速度方向（减速）
  | 'radial_in'     // 向地心方向
  | 'radial_out'    // 背离地心方向
  | 'normal';       // 轨道面法向

export type RiskLevel = 'critical' | 'warning' | 'safe';

export interface TrajectoryPoint {
  time: string;
  position_km: [number, number, number];
  velocity_km_s: [number, number, number];
  latitude: number;
  longitude: number;
  altitude_km: number;
}

export interface OrbitalElements {
  semi_major_axis_km: number;
  eccentricity: number;
  inclination_deg: number;
  raan_deg: number;
  arg_perigee_deg: number;
  true_anomaly_deg: number;
  period_minutes: number;
  apogee_km: number;
  perigee_km: number;
}

// ===== 变轨请求/响应 =====

export interface ManeuverRequest {
  norad_id: number;
  thrust_direction: ThrustDirection;
  acceleration_ms2: number;  // m/s²
  burn_duration_s: number;
  start_time?: string;
}

export interface ManeuverResponse {
  norad_id: number;
  original_trajectory: TrajectoryPoint[];
  new_trajectory: TrajectoryPoint[];
  orbital_elements_before: OrbitalElements;
  orbital_elements_after: OrbitalElements;
  delta_v_ms: number;
  burn_start: string;
  burn_end: string;
}

// ===== 碰撞检测 =====

export interface CollisionCheckRequest {
  primary_norad_id: number;
  trajectory_points: TrajectoryPoint[];
  check_window_hours?: number;
  altitude_filter_km?: number;
}

export interface CollisionPrediction {
  secondary_norad_id: number;
  secondary_name: string;
  tca: string;  // Time of Closest Approach
  miss_distance_km: number;
  relative_velocity_km_s: number;
  risk_level: RiskLevel;
  primary_position_km: [number, number, number];
  secondary_position_km: [number, number, number];
}

export interface CollisionCheckResponse {
  primary_norad_id: number;
  check_window_hours: number;
  collisions: CollisionPrediction[];
  total_checked: number;
}

// ===== 避让机动 =====

export interface AvoidanceRequest {
  primary_norad_id: number;
  collision: CollisionPrediction;
  safety_margin_km?: number;
}

export interface AvoidanceManeuver {
  burn_epoch: string;
  delta_v_ms: number;
  direction: ThrustDirection;
  original_miss_distance_km: number;
  new_miss_distance_km: number;
  lead_time_minutes: number;
}

export interface AvoidanceResponse {
  primary_norad_id: number;
  avoidance: AvoidanceManeuver;
  new_trajectory: TrajectoryPoint[];
  collision_avoided: boolean;
}

// ===== UI 状态 =====

export interface ThrustParams {
  direction: ThrustDirection;
  acceleration_ms2: number;
  burn_duration_s: number;
}

export interface ManeuverState {
  // 模拟状态
  isSimulating: boolean;
  isLoading: boolean;
  error: string | null;

  // 选中卫星
  selectedNoradId: number | null;

  // 推力参数
  thrustParams: ThrustParams;

  // 轨道数据
  originalTrajectory: TrajectoryPoint[];
  newTrajectory: TrajectoryPoint[];
  orbitalElementsBefore: OrbitalElements | null;
  orbitalElementsAfter: OrbitalElements | null;
  deltaV: number;

  // 碰撞检测
  isCheckingCollisions: boolean;
  collisionPredictions: CollisionPrediction[];

  // 避让
  avoidanceManeuver: AvoidanceManeuver | null;
  avoidanceTrajectory: TrajectoryPoint[];
  showAvoidance: boolean;
}
