/**
 * 范艾伦辐射带可视化组件
 * 包含3D剖面显示和2D示意图
 */
import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';

interface RadiationBeltsProps {
  viewer: Cesium.Viewer | null;
}

// 地球半径（km）
const EARTH_RADIUS_KM = 6371;

// 内辐射带参数（1000-6000 km）
const INNER_BELT = {
  minAltitude: 1000,
  maxAltitude: 6000,
  peakAltitude: 3000,
  color: '#ff6600',
  name: '内辐射带',
  description: '以质子为主，能量高',
};

// 外辐射带参数（13000-60000 km）
const OUTER_BELT = {
  minAltitude: 13000,
  maxAltitude: 60000,
  peakAltitude: 20000,
  color: '#00aaff',
  name: '外辐射带',
  description: '以电子为主，变化大',
};

export const RadiationBelts: React.FC<RadiationBeltsProps> = ({ viewer }) => {
  const entitiesRef = useRef<Cesium.Entity[]>([]);
  const [showDiagram, setShowDiagram] = useState(false);

  const { showInnerBelt, showOuterBelt, beltOpacity } = useSpaceEnvironmentStore();

  // 创建3D剖面切片
  useEffect(() => {
    if (!viewer) return;

    // 清除旧实体
    entitiesRef.current.forEach(entity => {
      if (viewer.entities.contains(entity)) {
        viewer.entities.remove(entity);
      }
    });
    entitiesRef.current = [];

    // 创建剖面切片（在XZ平面上显示）
    const createBeltSlice = (
      belt: typeof INNER_BELT,
      show: boolean,
      opacity: number
    ): Cesium.Entity[] => {
      const entities: Cesium.Entity[] = [];
      const color = Cesium.Color.fromCssColorString(belt.color);

      // 生成半圆弧形状的点（剖面）
      const innerRadius = (EARTH_RADIUS_KM + belt.minAltitude) * 1000;
      const outerRadius = (EARTH_RADIUS_KM + belt.maxAltitude) * 1000;
      const peakRadius = (EARTH_RADIUS_KM + belt.peakAltitude) * 1000;

      // 创建渐变填充的多个弧带
      const numLayers = 5;
      for (let layer = 0; layer < numLayers; layer++) {
        const r1 = innerRadius + (outerRadius - innerRadius) * (layer / numLayers);
        const r2 = innerRadius + (outerRadius - innerRadius) * ((layer + 1) / numLayers);

        // 计算该层的透明度（中心最亮）
        const distFromPeak = Math.abs((r1 + r2) / 2 - peakRadius) / (outerRadius - innerRadius);
        const layerOpacity = opacity * (1 - distFromPeak * 0.7) * 0.4;

        // 在XZ平面生成半圆弧（左侧和右侧）
        [-1, 1].forEach(side => {
          const positions: Cesium.Cartesian3[] = [];

          // 从-70度到+70度（避免极地区域）
          for (let angle = -70; angle <= 70; angle += 5) {
            const rad = Cesium.Math.toRadians(angle);
            // XZ平面的剖面
            const x = side * r1 * Math.cos(rad);
            const z = r1 * Math.sin(rad);
            positions.push(new Cesium.Cartesian3(x, 0, z));
          }
          // 返回路径（外圈）
          for (let angle = 70; angle >= -70; angle -= 5) {
            const rad = Cesium.Math.toRadians(angle);
            const x = side * r2 * Math.cos(rad);
            const z = r2 * Math.sin(rad);
            positions.push(new Cesium.Cartesian3(x, 0, z));
          }
          positions.push(positions[0]); // 闭合

          const entity = viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(positions),
              material: color.withAlpha(layerOpacity),
              perPositionHeight: true,
            },
            show,
          });
          entities.push(entity);
        });
      }

      return entities;
    };

    // 创建内辐射带剖面
    if (showInnerBelt) {
      const innerEntities = createBeltSlice(INNER_BELT, true, beltOpacity);
      entitiesRef.current.push(...innerEntities);
    }

    // 创建外辐射带剖面
    if (showOuterBelt) {
      const outerEntities = createBeltSlice(OUTER_BELT, true, beltOpacity);
      entitiesRef.current.push(...outerEntities);
    }

    return () => {
      entitiesRef.current.forEach(entity => {
        if (viewer && !viewer.isDestroyed() && viewer.entities.contains(entity)) {
          viewer.entities.remove(entity);
        }
      });
      entitiesRef.current = [];
    };
  }, [viewer, showInnerBelt, showOuterBelt, beltOpacity]);

  // 当任一辐射带开启时显示示意图
  useEffect(() => {
    setShowDiagram(showInnerBelt || showOuterBelt);
  }, [showInnerBelt, showOuterBelt]);

  // 2D剖面示意图
  if (!showDiagram) return null;

  return (
    <div className="radiation-belt-diagram">
      <div className="diagram-title">范艾伦辐射带剖面</div>
      <svg viewBox="0 0 300 200" className="diagram-svg">
        {/* 背景 */}
        <defs>
          <radialGradient id="innerBeltGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff6600" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#ff6600" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ff6600" stopOpacity="0.1" />
          </radialGradient>
          <radialGradient id="outerBeltGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00aaff" stopOpacity="0.1" />
            <stop offset="40%" stopColor="#00aaff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00aaff" stopOpacity="0.05" />
          </radialGradient>
        </defs>

        {/* 外辐射带 */}
        {showOuterBelt && (
          <ellipse
            cx="150"
            cy="100"
            rx="140"
            ry="90"
            fill="url(#outerBeltGrad)"
            stroke="#00aaff"
            strokeWidth="0.5"
            strokeOpacity="0.5"
          />
        )}

        {/* 内辐射带 */}
        {showInnerBelt && (
          <ellipse
            cx="150"
            cy="100"
            rx="65"
            ry="45"
            fill="url(#innerBeltGrad)"
            stroke="#ff6600"
            strokeWidth="0.5"
            strokeOpacity="0.5"
          />
        )}

        {/* 地球 */}
        <circle cx="150" cy="100" r="25" fill="#1a4a7a" stroke="#3a7aba" strokeWidth="1" />
        <ellipse cx="150" cy="100" rx="25" ry="24" fill="none" stroke="#2a5a9a" strokeWidth="0.5" />

        {/* 磁力线示意 */}
        <path
          d="M 150 75 Q 200 50 200 100 Q 200 150 150 125"
          fill="none"
          stroke="#ffffff"
          strokeWidth="0.5"
          strokeOpacity="0.3"
          strokeDasharray="2,2"
        />
        <path
          d="M 150 75 Q 100 50 100 100 Q 100 150 150 125"
          fill="none"
          stroke="#ffffff"
          strokeWidth="0.5"
          strokeOpacity="0.3"
          strokeDasharray="2,2"
        />

        {/* 标注 */}
        {showInnerBelt && (
          <>
            <line x1="75" y1="60" x2="100" y2="75" stroke="#ff6600" strokeWidth="1" />
            <text x="30" y="55" fill="#ff6600" fontSize="9" fontWeight="bold">内辐射带</text>
            <text x="30" y="67" fill="#ff9944" fontSize="8">1,000-6,000km</text>
          </>
        )}
        {showOuterBelt && (
          <>
            <line x1="250" y1="50" x2="220" y2="70" stroke="#00aaff" strokeWidth="1" />
            <text x="230" y="45" fill="#00aaff" fontSize="9" fontWeight="bold">外辐射带</text>
            <text x="225" y="57" fill="#44ccff" fontSize="8">13,000-60,000km</text>
          </>
        )}

        {/* 地球标注 */}
        <text x="150" y="103" fill="#ffffff" fontSize="8" textAnchor="middle">地球</text>

        {/* 比例尺 */}
        <line x1="20" y1="185" x2="80" y2="185" stroke="#888" strokeWidth="1" />
        <text x="50" y="195" fill="#888" fontSize="8" textAnchor="middle">~20,000 km</text>
      </svg>

      <div className="diagram-legend">
        {showInnerBelt && (
          <div className="legend-item">
            <span className="legend-color" style={{ backgroundColor: INNER_BELT.color }} />
            <span className="legend-text">{INNER_BELT.description}</span>
          </div>
        )}
        {showOuterBelt && (
          <div className="legend-item">
            <span className="legend-color" style={{ backgroundColor: OUTER_BELT.color }} />
            <span className="legend-text">{OUTER_BELT.description}</span>
          </div>
        )}
      </div>

      <style>{`
        .radiation-belt-diagram {
          position: absolute;
          left: 20px;
          bottom: 80px;
          background: rgba(10, 14, 26, 0.9);
          border: 1px solid #2d3a52;
          border-radius: 8px;
          padding: 10px;
          width: 220px;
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

export default RadiationBelts;
