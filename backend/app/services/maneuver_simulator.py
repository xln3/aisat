"""变轨模拟服务 - 连续推力轨道积分"""
from datetime import datetime, timedelta
from typing import List, Tuple, Optional
import numpy as np
from skyfield.api import load, EarthSatellite
from skyfield.positionlib import Geocentric

from ..schemas.simulation import (
    ThrustDirection, TrajectoryPoint, OrbitalElements,
    ManeuverRequest, ManeuverResponse
)


# 物理常数
MU_EARTH = 398600.4418  # km³/s² 地球引力常数
EARTH_RADIUS = 6371.0  # km


class ManeuverSimulator:
    """变轨模拟器 - 使用 RK4 积分连续推力"""

    def __init__(self):
        self.ts = load.timescale()

    def simulate_maneuver(
        self,
        tle_line1: str,
        tle_line2: str,
        name: str,
        request: ManeuverRequest,
    ) -> ManeuverResponse:
        """执行变轨模拟

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行
            name: 卫星名称
            request: 变轨请求参数

        Returns:
            变轨模拟结果
        """
        start_time = request.start_time or datetime.utcnow()
        burn_end = start_time + timedelta(seconds=request.burn_duration_s)

        # 获取初始状态向量
        sat = EarthSatellite(tle_line1, tle_line2, name, self.ts)
        t0 = self._datetime_to_skyfield(start_time)
        geocentric = sat.at(t0)

        initial_pos = np.array(geocentric.position.km)
        initial_vel = np.array(geocentric.velocity.km_per_s)

        # 计算变轨前轨道根数
        elements_before = self._state_to_elements(initial_pos, initial_vel)

        # 生成原始轨道轨迹（1.5个周期）
        period_s = elements_before.period_minutes * 60
        original_trajectory = self._generate_trajectory_from_tle(
            sat, start_time, duration_s=period_s * 1.5, step_s=60
        )

        # 执行连续推力积分
        final_pos, final_vel, burn_trajectory = self._propagate_with_thrust(
            initial_pos,
            initial_vel,
            request.acceleration_ms2 / 1000,  # 转换为 km/s²
            request.burn_duration_s,
            request.thrust_direction,
            start_time,
            step_s=1  # 1秒步长积分
        )

        # 计算变轨后轨道根数
        elements_after = self._state_to_elements(final_pos, final_vel)

        # 生成变轨后轨道轨迹
        post_burn_trajectory = self._propagate_orbit(
            final_pos, final_vel, burn_end,
            duration_s=period_s * 1.5, step_s=60
        )

        # 合并轨迹
        new_trajectory = burn_trajectory + post_burn_trajectory

        # 计算总 delta-v
        delta_v = request.acceleration_ms2 * request.burn_duration_s  # m/s

        return ManeuverResponse(
            norad_id=request.norad_id,
            original_trajectory=original_trajectory,
            new_trajectory=new_trajectory,
            orbital_elements_before=elements_before,
            orbital_elements_after=elements_after,
            delta_v_ms=delta_v,
            burn_start=start_time,
            burn_end=burn_end,
        )

    def _propagate_with_thrust(
        self,
        pos: np.ndarray,
        vel: np.ndarray,
        accel_km_s2: float,
        duration_s: float,
        direction: ThrustDirection,
        start_time: datetime,
        step_s: float = 1.0,
    ) -> Tuple[np.ndarray, np.ndarray, List[TrajectoryPoint]]:
        """使用 RK4 方法积分连续推力轨道

        Args:
            pos: 初始位置 [km]
            vel: 初始速度 [km/s]
            accel_km_s2: 加速度大小 [km/s²]
            duration_s: 推力持续时间 [s]
            direction: 推力方向
            start_time: 开始时间
            step_s: 积分步长 [s]

        Returns:
            (最终位置, 最终速度, 轨迹点列表)
        """
        trajectory = []
        state = np.concatenate([pos, vel])
        current_time = start_time

        steps = int(duration_s / step_s)
        record_interval = max(1, steps // 100)  # 记录约100个点

        for i in range(steps):
            # 计算推力方向（在当前状态下）
            thrust_vec = self._get_thrust_vector(
                state[:3], state[3:], direction, accel_km_s2
            )

            # RK4 积分
            state = self._rk4_step(state, thrust_vec, step_s)
            current_time += timedelta(seconds=step_s)

            # 记录轨迹点
            if i % record_interval == 0:
                trajectory.append(self._state_to_trajectory_point(
                    state[:3], state[3:], current_time
                ))

        return state[:3], state[3:], trajectory

    def _rk4_step(
        self,
        state: np.ndarray,
        thrust: np.ndarray,
        dt: float,
    ) -> np.ndarray:
        """RK4 单步积分

        Args:
            state: [x, y, z, vx, vy, vz]
            thrust: 推力加速度向量 [ax, ay, az] km/s²
            dt: 时间步长 [s]

        Returns:
            新状态
        """
        def derivatives(s, a_thrust):
            r = s[:3]
            v = s[3:]
            r_mag = np.linalg.norm(r)
            # 引力加速度 + 推力加速度
            a_grav = -MU_EARTH / (r_mag ** 3) * r
            a_total = a_grav + a_thrust
            return np.concatenate([v, a_total])

        k1 = derivatives(state, thrust)
        k2 = derivatives(state + 0.5 * dt * k1, thrust)
        k3 = derivatives(state + 0.5 * dt * k2, thrust)
        k4 = derivatives(state + dt * k3, thrust)

        return state + (dt / 6) * (k1 + 2*k2 + 2*k3 + k4)

    def _get_thrust_vector(
        self,
        pos: np.ndarray,
        vel: np.ndarray,
        direction: ThrustDirection,
        magnitude: float,
    ) -> np.ndarray:
        """计算推力向量

        Args:
            pos: 位置向量 [km]
            vel: 速度向量 [km/s]
            direction: 推力方向
            magnitude: 推力大小 [km/s²]

        Returns:
            推力加速度向量 [km/s²]
        """
        # 计算局部坐标系
        r_hat = pos / np.linalg.norm(pos)  # 径向单位向量
        h = np.cross(pos, vel)  # 角动量
        h_hat = h / np.linalg.norm(h)  # 轨道面法向
        v_hat = vel / np.linalg.norm(vel)  # 速度方向

        if direction == ThrustDirection.PROGRADE:
            return magnitude * v_hat
        elif direction == ThrustDirection.RETROGRADE:
            return -magnitude * v_hat
        elif direction == ThrustDirection.RADIAL_OUT:
            return magnitude * r_hat
        elif direction == ThrustDirection.RADIAL_IN:
            return -magnitude * r_hat
        elif direction == ThrustDirection.NORMAL:
            return magnitude * h_hat
        else:
            return np.zeros(3)

    def _propagate_orbit(
        self,
        pos: np.ndarray,
        vel: np.ndarray,
        start_time: datetime,
        duration_s: float,
        step_s: float = 60,
    ) -> List[TrajectoryPoint]:
        """无推力轨道传播（二体问题）

        Args:
            pos: 初始位置 [km]
            vel: 初始速度 [km/s]
            start_time: 开始时间
            duration_s: 传播时间 [s]
            step_s: 步长 [s]

        Returns:
            轨迹点列表
        """
        trajectory = []
        state = np.concatenate([pos, vel])
        current_time = start_time
        zero_thrust = np.zeros(3)

        steps = int(duration_s / step_s)
        for i in range(steps):
            state = self._rk4_step(state, zero_thrust, step_s)
            current_time += timedelta(seconds=step_s)
            trajectory.append(self._state_to_trajectory_point(
                state[:3], state[3:], current_time
            ))

        return trajectory

    def _generate_trajectory_from_tle(
        self,
        sat: EarthSatellite,
        start_time: datetime,
        duration_s: float,
        step_s: float = 60,
    ) -> List[TrajectoryPoint]:
        """从 TLE 生成轨迹（用于原始轨道）"""
        trajectory = []
        steps = int(duration_s / step_s)

        for i in range(steps):
            current_time = start_time + timedelta(seconds=i * step_s)
            t = self._datetime_to_skyfield(current_time)
            geocentric = sat.at(t)

            pos = np.array(geocentric.position.km)
            vel = np.array(geocentric.velocity.km_per_s)
            trajectory.append(self._state_to_trajectory_point(pos, vel, current_time))

        return trajectory

    def _state_to_trajectory_point(
        self,
        pos: np.ndarray,
        vel: np.ndarray,
        time: datetime,
    ) -> TrajectoryPoint:
        """状态向量转轨迹点（ECI 转地理坐标）"""
        # 使用 skyfield 进行正确的坐标转换（考虑地球自转）
        from skyfield.positionlib import Geocentric
        from skyfield.units import Distance, Velocity

        # 构建 Geocentric 位置对象
        t = self._datetime_to_skyfield(time)
        pos_obj = Geocentric(
            [Distance(km=pos[0]), Distance(km=pos[1]), Distance(km=pos[2])],
            velocity_km_per_s=[vel[0], vel[1], vel[2]],
            t=t
        )

        # 转换到地理坐标（自动考虑地球自转）
        subpoint = pos_obj.subpoint()

        r = np.linalg.norm(pos)
        altitude = r - EARTH_RADIUS

        return TrajectoryPoint(
            time=time,
            position_km=list(pos),
            velocity_km_s=list(vel),
            latitude=subpoint.latitude.degrees,
            longitude=subpoint.longitude.degrees,
            altitude_km=altitude,
        )

    def _state_to_elements(
        self,
        pos: np.ndarray,
        vel: np.ndarray,
    ) -> OrbitalElements:
        """状态向量转轨道根数"""
        r = np.linalg.norm(pos)
        v = np.linalg.norm(vel)

        # 比能量
        epsilon = v**2 / 2 - MU_EARTH / r

        # 半长轴
        a = -MU_EARTH / (2 * epsilon)

        # 角动量
        h = np.cross(pos, vel)
        h_mag = np.linalg.norm(h)

        # 倾角
        inc = np.degrees(np.arccos(h[2] / h_mag))

        # 节点向量
        n = np.cross([0, 0, 1], h)
        n_mag = np.linalg.norm(n)

        # 偏心率向量
        e_vec = ((v**2 - MU_EARTH / r) * pos - np.dot(pos, vel) * vel) / MU_EARTH
        e = np.linalg.norm(e_vec)

        # 升交点赤经
        if n_mag > 1e-10:
            raan = np.degrees(np.arctan2(n[1], n[0]))
            if raan < 0:
                raan += 360
        else:
            raan = 0

        # 近地点幅角
        if n_mag > 1e-10 and e > 1e-10:
            arg_p = np.degrees(np.arccos(np.clip(np.dot(n, e_vec) / (n_mag * e), -1, 1)))
            if e_vec[2] < 0:
                arg_p = 360 - arg_p
        else:
            arg_p = 0

        # 真近点角
        if e > 1e-10:
            nu = np.degrees(np.arccos(np.clip(np.dot(e_vec, pos) / (e * r), -1, 1)))
            if np.dot(pos, vel) < 0:
                nu = 360 - nu
        else:
            nu = 0

        # 轨道周期
        period = 2 * np.pi * np.sqrt(a**3 / MU_EARTH) / 60  # minutes

        # 远地点和近地点
        apogee = a * (1 + e) - EARTH_RADIUS
        perigee = a * (1 - e) - EARTH_RADIUS

        return OrbitalElements(
            semi_major_axis_km=a,
            eccentricity=e,
            inclination_deg=inc,
            raan_deg=raan,
            arg_perigee_deg=arg_p,
            true_anomaly_deg=nu,
            period_minutes=period,
            apogee_km=apogee,
            perigee_km=perigee,
        )

    def _datetime_to_skyfield(self, dt: datetime):
        """datetime 转 Skyfield Time"""
        return self.ts.utc(
            dt.year, dt.month, dt.day,
            dt.hour, dt.minute, dt.second + dt.microsecond / 1e6
        )


# 全局实例
maneuver_simulator = ManeuverSimulator()
