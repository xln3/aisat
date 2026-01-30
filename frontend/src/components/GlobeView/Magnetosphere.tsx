/**
 * 地磁层可视化组件
 * 显示地球磁场的磁层边界和磁力线
 */
import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';

interface MagnetosphereProps {
  viewer: Cesium.Viewer | null;
}

// 地球半径（km）
const EARTH_RADIUS_KM = 6371;

// 磁层参数
const MAGNETOSPHERE = {
  // 磁层顶（Magnetopause）日侧距离 ~10 Re
  dayside_distance: 10 * EARTH_RADIUS_KM,
  // 弓激波（Bow Shock）日侧距离 ~15 Re
  bow_shock_distance: 15 * EARTH_RADIUS_KM,
  // 磁尾夜侧延伸 ~100 Re
  nightside_extension: 100 * EARTH_RADIUS_KM,
};

export const Magnetosphere: React.FC<MagnetosphereProps> = ({ viewer }) => {
  const entitiesRef = useRef<Cesium.Entity[]>([]);
  const [showDiagram, setShowDiagram] = useState(false);

  const { showMagnetosphere, magnetosphereOpacity } = useSpaceEnvironmentStore();

  // 创建3D磁层可视化
  useEffect(() => {
    if (!viewer) return;

    // 清除旧实体
    entitiesRef.current.forEach(entity => {
      if (viewer.entities.contains(entity)) {
        viewer.entities.remove(entity);
      }
    });
    entitiesRef.current = [];

    if (!showMagnetosphere) return;

    const entities: Cesium.Entity[] = [];

    // 磁层可视化：创建椭圆形磁层（日侧压缩、夜侧拉伸）
    // 假设太阳在经度 0° 方向（正午位置）
    const numSegments = 120;

    // 1. 绘制磁层顶边界（赤道环，椭圆形）
    const magnetopausePositions: Cesium.Cartesian3[] = [];

    for (let i = 0; i <= numSegments; i++) {
      const longitude = (i / numSegments) * 360 - 180; // -180 到 180
      const lonRad = Cesium.Math.toRadians(longitude);

      // 计算到太阳方向的角度（0° = 正对太阳，180° = 背对太阳）
      const angleToSun = Math.abs(longitude); // 0 到 180

      // 椭圆形高度：日侧压缩（10 Re），夜侧拉伸（可达 30 Re）
      // 使用余弦插值实现平滑过渡
      const compressionFactor = Math.cos(lonRad) * 0.5 + 0.5; // 0 到 1
      const altitude = MAGNETOSPHERE.dayside_distance * 1000 *
        (1 + (1 - compressionFactor) * 2); // 10 Re 到 30 Re

      const position = Cesium.Cartesian3.fromDegrees(longitude, 0, altitude);
      magnetopausePositions.push(position);
    }

    const magnetopause = viewer.entities.add({
      polyline: {
        positions: magnetopausePositions,
        width: 3,
        material: Cesium.Color.LIME.withAlpha(magnetosphereOpacity),
      },
      show: showMagnetosphere,
    });
    entities.push(magnetopause);

    // 2. 绘制几条纬度环（表示磁层结构，也是椭圆形）
    const latitudes = [-45, -30, 0, 30, 45];
    latitudes.forEach(lat => {
      const positions: Cesium.Cartesian3[] = [];
      for (let i = 0; i <= numSegments; i++) {
        const longitude = (i / numSegments) * 360 - 180;
        const lonRad = Cesium.Math.toRadians(longitude);

        // 椭圆形高度（考虑纬度衰减）
        const compressionFactor = Math.cos(lonRad) * 0.5 + 0.5;
        const baseAltitude = MAGNETOSPHERE.dayside_distance * 1000 *
          (1 + (1 - compressionFactor) * 2);
        const altitude = baseAltitude * Math.cos(Cesium.Math.toRadians(lat)) * 0.9;

        const position = Cesium.Cartesian3.fromDegrees(longitude, lat, altitude);
        positions.push(position);
      }

      const latRing = viewer.entities.add({
        polyline: {
          positions,
          width: 1.5,
          material: new Cesium.PolylineDashMaterialProperty({
            color: Cesium.Color.CYAN.withAlpha(magnetosphereOpacity * 0.7),
            dashLength: 16,
          }),
        },
        show: showMagnetosphere,
      });
      entities.push(latRing);
    });

    // 3. 绘制经度环（磁力线近似）
    const longitudes = [0, 45, 90, 135, 180, -135, -90, -45];
    longitudes.forEach(lon => {
      const positions: Cesium.Cartesian3[] = [];
      for (let i = 0; i <= 60; i++) {
        const latitude = (i / 60) * 180 - 90; // -90 到 90
        const altitude = MAGNETOSPHERE.dayside_distance * 1000 * 0.8;
        const position = Cesium.Cartesian3.fromDegrees(lon, latitude, altitude);
        positions.push(position);
      }

      const lonRing = viewer.entities.add({
        polyline: {
          positions,
          width: 1.5,
          material: new Cesium.PolylineDashMaterialProperty({
            color: Cesium.Color.CYAN.withAlpha(magnetosphereOpacity * 0.6),
            dashLength: 12,
          }),
        },
        show: showMagnetosphere,
      });
      entities.push(lonRing);
    });

    // 4. 绘制弓激波（外层椭圆环，比磁层顶更扁）
    const bowShockPositions: Cesium.Cartesian3[] = [];
    for (let i = 0; i <= numSegments; i++) {
      const longitude = (i / numSegments) * 360 - 180;
      const lonRad = Cesium.Math.toRadians(longitude);

      // 弓激波更加压缩（日侧 15 Re，夜侧 45 Re）
      const compressionFactor = Math.cos(lonRad) * 0.5 + 0.5;
      const altitude = MAGNETOSPHERE.bow_shock_distance * 1000 *
        (1 + (1 - compressionFactor) * 2); // 15 Re 到 45 Re

      const position = Cesium.Cartesian3.fromDegrees(longitude, 0, altitude);
      bowShockPositions.push(position);
    }

    const bowShock = viewer.entities.add({
      polyline: {
        positions: bowShockPositions,
        width: 3,
        material: new Cesium.PolylineDashMaterialProperty({
          color: Cesium.Color.RED.withAlpha(magnetosphereOpacity * 0.8),
          dashLength: 20,
        }),
      },
      show: showMagnetosphere,
    });
    entities.push(bowShock);

    entitiesRef.current = entities;
    setShowDiagram(true);

    return () => {
      entitiesRef.current.forEach(entity => {
        if (viewer && !viewer.isDestroyed() && viewer.entities.contains(entity)) {
          viewer.entities.remove(entity);
        }
      });
      entitiesRef.current = [];
      setShowDiagram(false);
    };
  }, [viewer, showMagnetosphere, magnetosphereOpacity]);

  // 2D示意图
  if (!showDiagram) return null;

  return (
    <div className="magnetosphere-diagram">
      <div className="diagram-title">地球磁层剖面</div>
      <svg viewBox="0 0 300 200" className="diagram-svg">
        {/* 定义渐变 */}
        <defs>
          <radialGradient id="magnetosphereGrad" cx="55%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00ff88" stopOpacity="0.05" />
            <stop offset="50%" stopColor="#00ff88" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#00ff88" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 太阳风（箭头） */}
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <polygon points="0 0, 6 3, 0 6" fill="#ffaa00" />
          </marker>
        </defs>
        <line x1="280" y1="60" x2="220" y2="80" stroke="#ffaa00" strokeWidth="2" markerEnd="url(#arrowhead)" />
        <line x1="280" y1="100" x2="220" y2="100" stroke="#ffaa00" strokeWidth="2" markerEnd="url(#arrowhead)" />
        <line x1="280" y1="140" x2="220" y2="120" stroke="#ffaa00" strokeWidth="2" markerEnd="url(#arrowhead)" />
        <text x="285" y="100" fill="#ffaa00" fontSize="9" fontWeight="bold">太阳风</text>

        {/* 弓激波（红色虚线） */}
        <ellipse
          cx="150"
          cy="100"
          rx="130"
          ry="80"
          fill="none"
          stroke="#ff4444"
          strokeWidth="1.5"
          strokeDasharray="4,2"
          strokeOpacity="0.7"
        />

        {/* 磁层顶（绿色实线，日侧压缩） */}
        <path
          d="M 150 30 Q 80 30 50 100 Q 80 170 150 170 Q 180 170 210 150 Q 240 130 250 100 Q 240 70 210 50 Q 180 30 150 30"
          fill="url(#magnetosphereGrad)"
          stroke="#00ff88"
          strokeWidth="2"
        />

        {/* 磁尾 */}
        <path
          d="M 50 100 Q 30 90 10 80 M 50 100 Q 30 110 10 120"
          fill="none"
          stroke="#00ff88"
          strokeWidth="1.5"
          strokeDasharray="3,3"
          strokeOpacity="0.6"
        />

        {/* 磁力线 */}
        <path
          d="M 150 60 Q 200 40 220 100 Q 200 160 150 140"
          fill="none"
          stroke="#00ddff"
          strokeWidth="1"
          strokeDasharray="3,3"
          strokeOpacity="0.5"
        />
        <path
          d="M 150 70 Q 180 60 190 100 Q 180 140 150 130"
          fill="none"
          stroke="#00ddff"
          strokeWidth="1"
          strokeDasharray="3,3"
          strokeOpacity="0.5"
        />

        {/* 地球 */}
        <circle cx="150" cy="100" r="20" fill="#1a4a7a" stroke="#3a7aba" strokeWidth="1" />
        <text x="150" y="103" fill="#ffffff" fontSize="8" textAnchor="middle">地球</text>

        {/* 标注 */}
        <line x1="80" y1="50" x2="100" y2="65" stroke="#ff4444" strokeWidth="1" />
        <text x="40" y="45" fill="#ff4444" fontSize="9" fontWeight="bold">弓激波</text>
        <text x="35" y="57" fill="#ff8888" fontSize="8">~15 Re (~90,000km)</text>

        <line x1="190" y1="150" x2="170" y2="135" stroke="#00ff88" strokeWidth="1" />
        <text x="175" y="165" fill="#00ff88" fontSize="9" fontWeight="bold">磁层顶</text>
        <text x="170" y="177" fill="#88ffaa" fontSize="8">日侧 ~10 Re (~60,000km)</text>

        <text x="15" y="75" fill="#00ff88" fontSize="8">磁尾</text>
        <text x="10" y="125" fill="#88ffaa" fontSize="7">延伸&gt;100 Re</text>

        {/* 比例尺 */}
        <line x1="20" y1="185" x2="80" y2="185" stroke="#888" strokeWidth="1" />
        <text x="50" y="195" fill="#888" fontSize="8" textAnchor="middle">~50,000 km</text>
      </svg>

      <div className="diagram-legend">
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#00ff88' }} />
          <span className="legend-text">保护地球免受太阳风侵袭</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#00ddff' }} />
          <span className="legend-text">磁力线引导带电粒子</span>
        </div>
      </div>

      <style>{`
        .magnetosphere-diagram {
          position: absolute;
          right: 20px;
          bottom: 80px;
          background: rgba(10, 14, 26, 0.9);
          border: 1px solid #2d3a52;
          border-radius: 8px;
          padding: 10px;
          width: 240px;
          z-index: 100;
        }
        .diagram-title {
          color: #00d4ff;
          font-size: 11px;
          font-weight: 600;
          text-align: center;
          margin-bottom: 8px;
        }
        .diagram-svg {
          width: 100%;
          height: auto;
          display: block;
        }
        .diagram-legend {
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid #2d3a52;
        }
        .legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 4px;
        }
        .legend-color {
          width: 12px;
          height: 12px;
          border-radius: 2px;
        }
        .legend-text {
          color: #b0b8c8;
          font-size: 10px;
        }
      `}</style>
    </div>
  );
};

export default Magnetosphere;
