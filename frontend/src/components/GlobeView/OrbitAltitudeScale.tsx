/**
 * 轨道高度可视化比例尺组件
 * 显示 LEO/MEO/GEO/HEO 高度区间划分
 */
import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';

interface OrbitAltitudeScaleProps {
  viewer: Cesium.Viewer | null;
  show: boolean;
}

// 轨道高度区间（单位：km）
const ORBIT_REGIONS = [
  { name: 'LEO', nameZh: '低轨道', min: 200, max: 2000, color: '#00ff88', description: 'Low Earth Orbit' },
  { name: 'MEO', nameZh: '中轨道', min: 2000, max: 35786, color: '#ffaa00', description: 'Medium Earth Orbit' },
  { name: 'GEO', nameZh: '地球同步', min: 35786, max: 35786, color: '#ff4444', description: 'Geostationary Orbit' },
  { name: 'HEO', nameZh: '高轨道', min: 35786, max: 100000, color: '#aa44ff', description: 'High Earth Orbit' },
];

// 地球半径 (km)
const EARTH_RADIUS = 6371;

export const OrbitAltitudeScale: React.FC<OrbitAltitudeScaleProps> = ({ viewer, show }) => {
  const entitiesRef = useRef<Cesium.Entity[]>([]);
  const [visible, setVisible] = useState(show);

  useEffect(() => {
    setVisible(show);
  }, [show]);

  useEffect(() => {
    if (!viewer) return;

    // 清除旧的实体
    entitiesRef.current.forEach(entity => {
      viewer.entities.remove(entity);
    });
    entitiesRef.current = [];

    if (!visible) return;

    // 添加轨道高度环
    ORBIT_REGIONS.forEach((region) => {
      const color = Cesium.Color.fromCssColorString(region.color).withAlpha(0.15);
      const outlineColor = Cesium.Color.fromCssColorString(region.color).withAlpha(0.6);

      // LEO和MEO使用椭球壳显示
      if (region.name === 'LEO') {
        // LEO 外边界球
        const leoOuter = viewer.entities.add({
          position: Cesium.Cartesian3.ZERO,
          ellipsoid: {
            radii: new Cesium.Cartesian3(
              (EARTH_RADIUS + region.max) * 1000,
              (EARTH_RADIUS + region.max) * 1000,
              (EARTH_RADIUS + region.max) * 1000
            ),
            material: color,
            outline: true,
            outlineColor: outlineColor,
            outlineWidth: 1,
            slicePartitions: 24,
            stackPartitions: 24,
          },
          show: true,
        });
        entitiesRef.current.push(leoOuter);
      }

      // GEO 高度标记环（特殊处理，只显示一个环）
      if (region.name === 'GEO') {
        const geoAltitude = (EARTH_RADIUS + 35786) * 1000;

        // 在赤道平面添加一个圆环
        const positions = [];
        for (let i = 0; i <= 360; i += 5) {
          const rad = Cesium.Math.toRadians(i);
          positions.push(new Cesium.Cartesian3(
            geoAltitude * Math.cos(rad),
            geoAltitude * Math.sin(rad),
            0
          ));
        }

        const geoRing = viewer.entities.add({
          polyline: {
            positions: positions,
            width: 2,
            material: new Cesium.PolylineGlowMaterialProperty({
              glowPower: 0.3,
              color: Cesium.Color.fromCssColorString(region.color),
            }),
          },
          show: true,
        });
        entitiesRef.current.push(geoRing);
      }
    });

    return () => {
      entitiesRef.current.forEach(entity => {
        if (viewer && !viewer.isDestroyed()) {
          viewer.entities.remove(entity);
        }
      });
      entitiesRef.current = [];
    };
  }, [viewer, visible]);

  if (!show) return null;

  return (
    <div className="orbit-altitude-scale">
      <div className="scale-title">轨道高度</div>
      <div className="scale-bar">
        {ORBIT_REGIONS.map((region) => (
          <div
            key={region.name}
            className="scale-region"
            style={{
              backgroundColor: region.color,
              flex: region.name === 'GEO' ? 0.5 : 1,
            }}
          >
            <span className="region-name">{region.name}</span>
            <span className="region-name-zh">{region.nameZh}</span>
          </div>
        ))}
      </div>
      <div className="scale-labels">
        <span>200km</span>
        <span>2,000km</span>
        <span>35,786km</span>
        <span>100,000km+</span>
      </div>
      <style>{`
        .orbit-altitude-scale {
          position: absolute;
          right: 20px;
          top: 50%;
          transform: translateY(-50%);
          background: rgba(10, 14, 26, 0.85);
          border: 1px solid #2d3a52;
          border-radius: 8px;
          padding: 12px;
          width: 80px;
          z-index: 100;
        }
        .scale-title {
          color: #00d4ff;
          font-size: 11px;
          font-weight: 600;
          text-align: center;
          margin-bottom: 8px;
        }
        .scale-bar {
          display: flex;
          flex-direction: column;
          height: 200px;
          border-radius: 4px;
          overflow: hidden;
        }
        .scale-region {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 4px 2px;
          border-bottom: 1px solid rgba(255,255,255,0.2);
        }
        .scale-region:last-child {
          border-bottom: none;
        }
        .region-name {
          color: #fff;
          font-size: 10px;
          font-weight: 600;
        }
        .region-name-zh {
          color: rgba(255,255,255,0.7);
          font-size: 9px;
        }
        .scale-labels {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          height: 200px;
          margin-top: 4px;
          font-size: 9px;
          color: #8892b0;
        }
        .scale-labels span {
          text-align: right;
        }
      `}</style>
    </div>
  );
};

export default OrbitAltitudeScale;
