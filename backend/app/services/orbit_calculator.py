"""轨道计算服务 - 使用 Skyfield 和 SGP4"""
from datetime import datetime, timedelta
from typing import List, Dict, Optional
from skyfield.api import load, EarthSatellite
from skyfield.timelib import Time
import numpy as np


class OrbitCalculator:
    """卫星轨道计算器"""

    def __init__(self):
        self.ts = load.timescale()
        self._satellite_cache: Dict[str, EarthSatellite] = {}

    def get_position(
        self,
        tle_line1: str,
        tle_line2: str,
        name: str,
        time: Optional[datetime] = None,
    ) -> dict:
        """计算单颗卫星在指定时间的位置

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行
            name: 卫星名称
            time: 计算时间，默认为当前时间

        Returns:
            包含位置信息的字典
        """
        if time is None:
            time = datetime.utcnow()

        sat = self._get_or_create_satellite(name, tle_line1, tle_line2)
        t = self.ts.utc(time.year, time.month, time.day,
                        time.hour, time.minute, time.second + time.microsecond / 1e6)

        geocentric = sat.at(t)
        subpoint = geocentric.subpoint()

        # 计算速度大小
        velocity = geocentric.velocity.km_per_s
        velocity_magnitude = np.sqrt(sum(v**2 for v in velocity))

        return {
            "latitude": subpoint.latitude.degrees,
            "longitude": subpoint.longitude.degrees,
            "altitude_km": subpoint.elevation.km,
            "velocity_km_s": velocity_magnitude,
        }

    def get_orbit_path(
        self,
        tle_line1: str,
        tle_line2: str,
        name: str,
        start: Optional[datetime] = None,
        periods: float = 1.5,
        points: int = 100,
    ) -> List[dict]:
        """计算轨道路径点（用于轨迹渲染）

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行
            name: 卫星名称
            start: 起始时间，默认为当前时间
            periods: 轨道周期数
            points: 路径点数量

        Returns:
            路径点列表
        """
        if start is None:
            start = datetime.utcnow()

        sat = self._get_or_create_satellite(name, tle_line1, tle_line2)

        # 计算轨道周期
        mean_motion = float(tle_line2[52:63])  # rev/day
        period_minutes = 1440.0 / mean_motion
        duration = timedelta(minutes=period_minutes * periods)

        path = []
        for i in range(points):
            t = start + (duration * i / points)
            pos = self.get_position(tle_line1, tle_line2, name, t)
            pos["time"] = t.isoformat()
            path.append(pos)

        return path

    def batch_positions(
        self,
        satellites: List[dict],
        time: Optional[datetime] = None,
    ) -> List[dict]:
        """批量计算多颗卫星位置（性能优化）

        Args:
            satellites: 卫星列表，每个包含 name, tle_line1, tle_line2, norad_id
            time: 计算时间，默认为当前时间

        Returns:
            位置列表
        """
        if time is None:
            time = datetime.utcnow()

        t = self.ts.utc(time.year, time.month, time.day,
                        time.hour, time.minute, time.second + time.microsecond / 1e6)

        results = []
        for sat_data in satellites:
            try:
                if not sat_data.get("tle_line1") or not sat_data.get("tle_line2"):
                    continue

                sat = self._get_or_create_satellite(
                    sat_data["name"],
                    sat_data["tle_line1"],
                    sat_data["tle_line2"]
                )
                geocentric = sat.at(t)
                subpoint = geocentric.subpoint()

                lat = subpoint.latitude.degrees
                lon = subpoint.longitude.degrees
                alt = subpoint.elevation.km

                # 跳过无效的位置数据 (NaN 或 Inf)
                if np.isnan(lat) or np.isnan(lon) or np.isnan(alt):
                    continue
                if np.isinf(lat) or np.isinf(lon) or np.isinf(alt):
                    continue

                results.append({
                    "norad_id": sat_data["norad_id"],
                    "latitude": float(lat),
                    "longitude": float(lon),
                    "altitude_km": float(alt),
                })
            except Exception:
                # 跳过计算失败的卫星
                continue

        return results

    def get_state_vector_eci(
        self,
        tle_line1: str,
        tle_line2: str,
        name: str,
        time: Optional[datetime] = None,
    ) -> dict:
        """获取卫星在 ECI (地心惯性坐标系) 中的状态向量

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行
            name: 卫星名称
            time: 计算时间，默认为当前时间

        Returns:
            包含位置(km)和速度(km/s)的状态向量字典
        """
        if time is None:
            time = datetime.utcnow()

        sat = self._get_or_create_satellite(name, tle_line1, tle_line2)
        t = self.ts.utc(time.year, time.month, time.day,
                        time.hour, time.minute, time.second + time.microsecond / 1e6)

        geocentric = sat.at(t)

        # 位置 (km) - GCRS 坐标系，与 ECI 等效用于轨道计算
        position_km = geocentric.position.km
        # 速度 (km/s)
        velocity_km_s = geocentric.velocity.km_per_s

        return {
            "position_km": list(position_km),  # [x, y, z]
            "velocity_km_s": list(velocity_km_s),  # [vx, vy, vz]
            "epoch": time.isoformat(),
        }

    def get_orbital_parameters(
        self,
        tle_line1: str,
        tle_line2: str,
    ) -> dict:
        """从 TLE 提取轨道参数

        Args:
            tle_line1: TLE 第一行
            tle_line2: TLE 第二行

        Returns:
            轨道参数字典
        """
        # TLE 格式解析
        # Line 2: 倾角、升交点赤经、偏心率、近地点幅角、平近点角、平均角速度
        inclination = float(tle_line2[8:16])
        eccentricity = float("0." + tle_line2[26:33])
        mean_motion = float(tle_line2[52:63])

        # 计算半长轴 (km)
        # n = sqrt(mu / a^3), mu = 398600.4418 km^3/s^2
        mu = 398600.4418
        n_rad_s = mean_motion * 2 * np.pi / 86400  # 转换为 rad/s
        semi_major_axis = (mu / (n_rad_s ** 2)) ** (1/3)

        # 计算远地点和近地点高度
        earth_radius = 6371  # km
        apogee = semi_major_axis * (1 + eccentricity) - earth_radius
        perigee = semi_major_axis * (1 - eccentricity) - earth_radius

        # 轨道周期
        period_minutes = 1440.0 / mean_motion

        return {
            "inclination_deg": inclination,
            "eccentricity": eccentricity,
            "semi_major_axis_km": semi_major_axis,
            "apogee_km": apogee,
            "perigee_km": perigee,
            "period_minutes": period_minutes,
            "mean_motion": mean_motion,
        }

    def _get_or_create_satellite(
        self,
        name: str,
        line1: str,
        line2: str,
    ) -> EarthSatellite:
        """获取或创建 EarthSatellite 对象（带缓存）"""
        cache_key = f"{name}_{line1[:18]}"
        if cache_key not in self._satellite_cache:
            self._satellite_cache[cache_key] = EarthSatellite(line1, line2, name, self.ts)
        return self._satellite_cache[cache_key]

    def clear_cache(self):
        """清除卫星缓存"""
        self._satellite_cache.clear()


# 全局实例
orbit_calculator = OrbitCalculator()
