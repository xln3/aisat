/**
 * 3D 地球视图组件 - 使用 satellite.js 前端计算轨道
 */
import { useEffect, useRef, useCallback, useState } from 'react';
import * as Cesium from 'cesium';
import * as satellite from 'satellite.js';
import 'cesium/Build/Cesium/Widgets/widgets.css';

const {
  Viewer,
  Cartesian3,
  Color,
  PointPrimitiveCollection,
  PolylineCollection,
  SceneMode,
  defined,
  ScreenSpaceEventType,
  JulianDate,
  ClockStep,
  Material,
  Terrain,
  Ion,
  ImageryLayer,
  OpenStreetMapImageryProvider,
} = Cesium;

import { useSatelliteStore } from '../../stores/satelliteStore';
import { useTimeControlStore } from '../../stores/timeControlStore';
import { useManeuverStore } from '../../stores/maneuverStore';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';
import type { Satellite } from '../../types/satellite';
import type { TrajectoryPoint } from '../../types/maneuver';
import './GlobeView.css';

// 空间环境可视化组件
import { RadiationBelts } from './RadiationBelts';
import { SolarWind } from './SolarWind';
import { CosmicRays } from './CosmicRays';
import { Magnetosphere } from './Magnetosphere';
import { OrbitAltitudeScale } from './OrbitAltitudeScale';

// Cesium Ion 令牌 - 用于访问 World Terrain 等资源
// 在 frontend/.env 文件中设置 VITE_CESIUM_ION_TOKEN
// 免费获取: https://cesium.com/ion/tokens
const CESIUM_ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined;
console.log('Cesium Ion Token:', CESIUM_ION_TOKEN ? '已配置' : '未配置');
if (CESIUM_ION_TOKEN) {
  Ion.defaultAccessToken = CESIUM_ION_TOKEN;
}

interface GlobeViewProps {
  is2D?: boolean;
  onSatelliteClick?: (noradId: number) => void;
}

interface SatelliteRecord {
  satrec: satellite.SatRec;
  satellite: Satellite;
  point: Cesium.PointPrimitive;
  orbit?: Cesium.Polyline;
  periodMinutes: number;
}

// 计算轨道周期（分钟）
function getOrbitalPeriod(tle_line2: string): number {
  try {
    const meanMotion = parseFloat(tle_line2.substring(52, 63));
    return 1440.0 / meanMotion; // 分钟
  } catch {
    return 90; // 默认 90 分钟
  }
}

export const GlobeView: React.FC<GlobeViewProps> = ({ is2D = false, onSatelliteClick }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const pointsRef = useRef<Cesium.PointPrimitiveCollection | null>(null);
  const orbitsRef = useRef<Cesium.PolylineCollection | null>(null);
  const satelliteRecordsRef = useRef<Map<number, SatelliteRecord>>(new Map());
  const animationFrameRef = useRef<number>(0);
  const selectedOrbitRef = useRef<Cesium.Polyline | null>(null);
  const labelsLayerRef = useRef<Cesium.ImageryLayer | null>(null);

  // 变轨模拟轨道引用
  const maneuverOrbitsRef = useRef<{
    original?: Cesium.Polyline;
    new?: Cesium.Polyline;
    avoidance?: Cesium.Polyline;
    collisionPoints: Cesium.PointPrimitive[];
  }>({ collisionPoints: [] });

  const [showOrbits, setShowOrbits] = useState(true);
  const [showLighting, setShowLighting] = useState(true);
  const [showTerrain, setShowTerrain] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [showAltitudeScale, setShowAltitudeScale] = useState(false);
  const [terrainLoaded, setTerrainLoaded] = useState(false);

  const {
    satellites,
    viewMode,
    filters,
    selectedSatelliteId,
    selectSatelliteByNorad,
  } = useSatelliteStore();

  const { showMagnetosphere, setShowMagnetosphere } = useSpaceEnvironmentStore();

  const { getCurrentTime } = useTimeControlStore();

  // 变轨模拟状态
  const {
    isSimulating,
    originalTrajectory,
    newTrajectory,
    avoidanceTrajectory,
    showAvoidance,
    collisionPredictions,
  } = useManeuverStore();

  // 根据卫星类型获取颜色
  const getColor = useCallback((sat: Satellite): Cesium.Color => {
    if (sat.is_special) {
      const tags = sat.special_tags || [];
      if (tags.includes('AI')) return Color.RED;
      if (tags.includes('high_compute')) return Color.ORANGE;
      if (tags.includes('AI_SoC')) return Color.YELLOW;
      if (tags.includes('AIRAN')) return Color.PURPLE;
      return Color.MAGENTA;
    }

    switch (sat.constellation) {
      case 'starlink':
        return Color.CYAN;
      case 'oneweb':
        return Color.LIME;
      case 'gps':
        return Color.GOLD;
      case 'glonass':
        return Color.ORANGERED;
      case 'galileo':
        return Color.DODGERBLUE;
      case 'beidou':
        return Color.CRIMSON;
      case 'iridium':
        return Color.AQUA;
      default:
        return Color.WHITE;
    }
  }, []);

  // 获取点大小
  const getPixelSize = useCallback((sat: Satellite): number => {
    if (sat.is_special) return 10;
    if (['gps', 'glonass', 'galileo', 'beidou'].includes(sat.constellation || '')) return 6;
    if (sat.constellation === 'starlink' || sat.constellation === 'oneweb') return 3;
    return 4;
  }, []);

  // 是否应该显示轨道
  const shouldShowOrbit = useCallback((sat: Satellite): boolean => {
    if (!showOrbits) return false;
    // 导航卫星和特种卫星显示轨道
    return sat.is_special || ['gps', 'glonass', 'galileo', 'beidou'].includes(sat.constellation || '');
  }, [showOrbits]);

  // 判断是否应该显示卫星
  const shouldShow = useCallback((sat: Satellite): boolean => {
    const { displayMode } = viewMode;
    const { constellations, showInactive } = filters;

    if (!showInactive && sat.status !== 'active') return false;

    switch (displayMode) {
      case 'minimal':
        return sat.is_special;
      case 'special':
        return sat.is_special || ['gps', 'glonass', 'galileo', 'beidou'].includes(sat.constellation || '');
      case 'constellation':
        return constellations.length === 0 || constellations.includes(sat.constellation || '');
      case 'all':
        return true;
      default:
        return sat.is_special;
    }
  }, [viewMode, filters]);

  // 使用 satellite.js 计算卫星位置
  const calculatePosition = useCallback((satrec: satellite.SatRec, date: Date) => {
    const positionAndVelocity = satellite.propagate(satrec, date);

    if (!positionAndVelocity || typeof positionAndVelocity.position === 'boolean' || !positionAndVelocity.position) {
      return null;
    }

    const positionEci = positionAndVelocity.position as satellite.EciVec3<number>;
    const gmst = satellite.gstime(date);
    const positionGd = satellite.eciToGeodetic(positionEci, gmst);

    const longitude = satellite.degreesLong(positionGd.longitude);
    const latitude = satellite.degreesLat(positionGd.latitude);
    const altitude = positionGd.height * 1000; // km to m

    if (isNaN(longitude) || isNaN(latitude) || isNaN(altitude)) {
      return null;
    }

    return { longitude, latitude, altitude };
  }, []);

  // 计算轨道路径点（以当前时刻为中心，前后各半个周期）
  const calculateOrbitPath = useCallback((satrec: satellite.SatRec, periodMinutes: number, points: number = 120, baseTime?: Date): Cesium.Cartesian3[] => {
    const positions: Cesium.Cartesian3[] = [];
    const now = baseTime || getCurrentTime();
    const intervalMs = (periodMinutes * 60 * 1000) / points;
    const halfPoints = Math.floor(points / 2);

    // 从 -半周期 到 +半周期（以当前时刻为中心）
    for (let i = -halfPoints; i <= halfPoints; i++) {
      const time = new Date(now.getTime() + i * intervalMs);
      const pos = calculatePosition(satrec, time);
      if (pos) {
        positions.push(Cartesian3.fromDegrees(pos.longitude, pos.latitude, pos.altitude));
      }
    }

    return positions;
  }, [calculatePosition, getCurrentTime]);

  // 初始化 Cesium Viewer
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    // 只有配置了 Ion 令牌时才加载 World Terrain
    const terrainOption = CESIUM_ION_TOKEN
      ? Terrain.fromWorldTerrain({
          requestVertexNormals: true,  // 启用法线，改善光照效果
          requestWaterMask: true,      // 启用水面遮罩，区分陆地和海洋
        })
      : undefined;

    if (CESIUM_ION_TOKEN) {
      setTerrainLoaded(true);
    }

    const viewer = new Viewer(containerRef.current, {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      scene3DOnly: !is2D,
      sceneMode: is2D ? SceneMode.SCENE2D : SceneMode.SCENE3D,
      // 使用 Cesium Ion 卫星影像（需要令牌）
      baseLayer: CESIUM_ION_TOKEN
        ? ImageryLayer.fromWorldImagery({})
        : undefined,
      terrain: terrainOption,
    });

    (viewer.cesiumWidget.creditContainer as HTMLElement).style.display = 'none';

    // 启用太阳光照 - 显示昼夜区域
    viewer.scene.globe.enableLighting = true;
    if (viewer.scene.sun) {
      viewer.scene.sun.show = true;
    }

    // 大气层效果
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.show = true;
    }
    viewer.scene.globe.showGroundAtmosphere = true;

    // 设置时钟 - 让地球姿态与时间同步
    viewer.clock.currentTime = JulianDate.now();
    viewer.clock.shouldAnimate = true;
    viewer.clock.multiplier = 1.0;
    // 根据时间模式设置时钟步进方式
    viewer.clock.clockStep = ClockStep.SYSTEM_CLOCK;

    // 创建点集合
    const points = new PointPrimitiveCollection();
    viewer.scene.primitives.add(points);
    pointsRef.current = points;

    // 创建轨道线集合
    const orbits = new PolylineCollection();
    viewer.scene.primitives.add(orbits);
    orbitsRef.current = orbits;

    // 添加行政区划标注叠加层（默认隐藏）
    const labelsLayer = viewer.imageryLayers.addImageryProvider(
      new OpenStreetMapImageryProvider({
        url: 'https://a.tile.openstreetmap.org/',
      })
    );
    labelsLayer.alpha = 0.5;  // 半透明叠加
    labelsLayer.show = false; // 默认隐藏
    labelsLayerRef.current = labelsLayer;

    // 点击事件
    viewer.screenSpaceEventHandler.setInputAction(
      (event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        const picked = viewer.scene.pick(event.position);
        if (defined(picked) && picked.id?.norad_id) {
          selectSatelliteByNorad(picked.id.norad_id);
          onSatelliteClick?.(picked.id.norad_id);
        }
      },
      ScreenSpaceEventType.LEFT_CLICK
    );

    viewerRef.current = viewer;

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      viewer.destroy();
      viewerRef.current = null;
      pointsRef.current = null;
      orbitsRef.current = null;
      labelsLayerRef.current = null;
      satelliteRecordsRef.current.clear();
    };
  }, [is2D]);

  // 切换 2D/3D 模式
  useEffect(() => {
    if (!viewerRef.current) return;
    viewerRef.current.scene.mode = is2D ? SceneMode.SCENE2D : SceneMode.SCENE3D;
  }, [is2D]);

  // 切换光照效果
  useEffect(() => {
    if (!viewerRef.current) return;
    viewerRef.current.scene.globe.enableLighting = showLighting;
  }, [showLighting]);

  // 切换地形显示
  useEffect(() => {
    if (!viewerRef.current) return;
    // 控制地形夸张度：0 表示平面，1 表示正常高度
    viewerRef.current.scene.verticalExaggeration = showTerrain ? 1.0 : 0.0;
  }, [showTerrain]);

  // 切换行政区划标注
  useEffect(() => {
    if (!labelsLayerRef.current) return;
    labelsLayerRef.current.show = showLabels;
  }, [showLabels]);

  // 初始化卫星并启动动画循环
  useEffect(() => {
    if (!pointsRef.current || !orbitsRef.current || satellites.length === 0) return;

    const points = pointsRef.current;
    const orbits = orbitsRef.current;
    const records = satelliteRecordsRef.current;

    // 清除现有
    points.removeAll();
    orbits.removeAll();
    records.clear();
    selectedOrbitRef.current = null;

    let validCount = 0;
    let orbitCount = 0;
    let noTleCount = 0;
    let parseFailCount = 0;
    let calcFailCount = 0;

    // 初始化所有卫星
    satellites.forEach((sat) => {
      if (!sat.tle_line1 || !sat.tle_line2) {
        noTleCount++;
        return;
      }

      try {
        const satrec = satellite.twoline2satrec(sat.tle_line1, sat.tle_line2);
        if (satrec.error !== 0) {
          parseFailCount++;
          return;
        }
        const periodMinutes = getOrbitalPeriod(sat.tle_line2);

        // 计算初始位置
        const now = new Date();
        const pos = calculatePosition(satrec, now);
        if (!pos) {
          calcFailCount++;
          return;
        }

        const show = shouldShow(sat);
        const color = getColor(sat);

        // 添加卫星点
        const point = points.add({
          position: Cartesian3.fromDegrees(pos.longitude, pos.latitude, pos.altitude),
          pixelSize: getPixelSize(sat),
          color: color,
          show,
          id: { norad_id: sat.norad_id, name: sat.name },
        });

        const record: SatelliteRecord = { satrec, satellite: sat, point, periodMinutes };

        // 为导航卫星和特种卫星添加轨道
        if (shouldShowOrbit(sat)) {
          const orbitPositions = calculateOrbitPath(satrec, periodMinutes, 120);
          if (orbitPositions.length > 10) {
            const orbit = orbits.add({
              positions: orbitPositions,
              width: 0.8,
              material: Material.fromType('Color', {
                color: color.withAlpha(0.5),
              }),
              show,
            });
            record.orbit = orbit;
            orbitCount++;
          }
        }

        records.set(sat.norad_id, record);
        validCount++;
      } catch (e) {
        parseFailCount++;
      }
    });

    console.log(`卫星加载统计:
  总数: ${satellites.length}
  有效显示: ${validCount}
  无TLE数据: ${noTleCount}
  解析失败: ${parseFailCount}
  计算失败: ${calcFailCount}
  绘制轨道: ${orbitCount}`);

    // 动画循环 - 更新卫星位置和轨道
    // 实时模式：500ms 更新位置，30s 更新轨道
    // 模拟模式：根据倍速调整更新频率
    let lastUpdate = 0;
    let lastOrbitUpdate = 0;

    const animate = (timestamp: number) => {
      const currentMultiplier = useTimeControlStore.getState().multiplier;
      const currentMode = useTimeControlStore.getState().mode;
      const isPaused = useTimeControlStore.getState().isPaused;

      // 根据模式和倍速调整更新间隔
      // 高倍速时需要更频繁更新以保证动画流畅
      // 但也要考虑性能，不能太频繁
      let UPDATE_INTERVAL: number;
      let ORBIT_UPDATE_INTERVAL: number;

      if (currentMode === 'simulation') {
        if (currentMultiplier >= 1000) {
          UPDATE_INTERVAL = 33; // ~30fps，确保1000x倍速流畅
          ORBIT_UPDATE_INTERVAL = 2000;
        } else if (currentMultiplier >= 100) {
          UPDATE_INTERVAL = 50; // ~20fps
          ORBIT_UPDATE_INTERVAL = 5000;
        } else if (currentMultiplier >= 10) {
          UPDATE_INTERVAL = 100; // ~10fps
          ORBIT_UPDATE_INTERVAL = 10000;
        } else {
          UPDATE_INTERVAL = 200; // ~5fps，低倍速不需要太高帧率
          ORBIT_UPDATE_INTERVAL = 30000;
        }
      } else {
        UPDATE_INTERVAL = 500; // 实时模式保持低频率
        ORBIT_UPDATE_INTERVAL = 30000;
      }

      if (timestamp - lastUpdate >= UPDATE_INTERVAL) {
        lastUpdate = timestamp;
        const currentTime = useTimeControlStore.getState().getCurrentTime();

        // 更新 Cesium 时钟以同步地球姿态和光照
        if (viewerRef.current) {
          viewerRef.current.clock.currentTime = JulianDate.fromDate(currentTime);
        }

        if (!isPaused || currentMode === 'realtime') {
          records.forEach((record) => {
            try {
              const pos = calculatePosition(record.satrec, currentTime);
              if (pos && record.point) {
                record.point.position = Cartesian3.fromDegrees(
                  pos.longitude,
                  pos.latitude,
                  pos.altitude
                );
              }
            } catch (e) {
              // 忽略
            }
          });
        }
      }

      // 定期更新轨道位置（只更新可见的轨道）
      if (timestamp - lastOrbitUpdate >= ORBIT_UPDATE_INTERVAL) {
        lastOrbitUpdate = timestamp;
        const currentTime = useTimeControlStore.getState().getCurrentTime();
        records.forEach((record) => {
          if (record.orbit && record.orbit.show) {
            try {
              const newPositions = calculateOrbitPath(record.satrec, record.periodMinutes, 120, currentTime);
              if (newPositions.length > 10) {
                record.orbit.positions = newPositions;
              }
            } catch (e) {
              // 忽略
            }
          }
        });
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [satellites, calculatePosition, calculateOrbitPath, shouldShow, shouldShowOrbit, getColor, getPixelSize]);

  // 更新可见性
  useEffect(() => {
    const records = satelliteRecordsRef.current;
    records.forEach((record) => {
      const show = shouldShow(record.satellite);
      if (record.point) {
        record.point.show = show;
      }
      if (record.orbit) {
        record.orbit.show = show && shouldShowOrbit(record.satellite);
      }
    });
  }, [viewMode, filters, shouldShow, shouldShowOrbit]);

  // 选中卫星时显示其轨道并飞到
  useEffect(() => {
    if (!viewerRef.current || !orbitsRef.current) return;

    const orbits = orbitsRef.current;
    const records = satelliteRecordsRef.current;

    // 移除之前选中的高亮轨道
    if (selectedOrbitRef.current) {
      orbits.remove(selectedOrbitRef.current);
      selectedOrbitRef.current = null;
    }

    if (!selectedSatelliteId) return;

    const sat = satellites.find((s) => s.id === selectedSatelliteId);
    if (!sat) return;

    const record = records.get(sat.norad_id);
    if (!record) return;

    // 为选中的卫星添加高亮轨道
    const orbitPositions = calculateOrbitPath(record.satrec, record.periodMinutes, 180);
    if (orbitPositions.length > 10) {
      const highlightOrbit = orbits.add({
        positions: orbitPositions,
        width: 1.5,
        material: Material.fromType('Color', {
          color: Color.YELLOW,
        }),
        show: true,
      });
      selectedOrbitRef.current = highlightOrbit;
    }

    // 飞到选中的卫星
    const pos = calculatePosition(record.satrec, getCurrentTime());
    if (pos) {
      viewerRef.current.camera.flyTo({
        destination: Cartesian3.fromDegrees(
          pos.longitude,
          pos.latitude,
          pos.altitude + 2000000
        ),
        duration: 1.5,
      });
    }
  }, [selectedSatelliteId, satellites, calculatePosition, calculateOrbitPath]);

  // 辅助函数：将轨迹点转换为 Cesium 坐标
  const trajectoryToPositions = useCallback((trajectory: TrajectoryPoint[]): Cesium.Cartesian3[] => {
    return trajectory.map((point) =>
      Cartesian3.fromDegrees(point.longitude, point.latitude, point.altitude_km * 1000)
    );
  }, []);

  // 变轨模拟轨道可视化
  useEffect(() => {
    if (!orbitsRef.current || !pointsRef.current) return;

    const orbits = orbitsRef.current;
    const points = pointsRef.current;
    const maneuverOrbits = maneuverOrbitsRef.current;

    // 清除之前的变轨轨道
    if (maneuverOrbits.original) {
      orbits.remove(maneuverOrbits.original);
      maneuverOrbits.original = undefined;
    }
    if (maneuverOrbits.new) {
      orbits.remove(maneuverOrbits.new);
      maneuverOrbits.new = undefined;
    }
    if (maneuverOrbits.avoidance) {
      orbits.remove(maneuverOrbits.avoidance);
      maneuverOrbits.avoidance = undefined;
    }
    // 清除碰撞点
    maneuverOrbits.collisionPoints.forEach((p) => points.remove(p));
    maneuverOrbits.collisionPoints = [];

    if (!isSimulating) return;

    // 添加原始轨道（白色虚线）
    if (originalTrajectory.length > 0) {
      const positions = trajectoryToPositions(originalTrajectory);
      maneuverOrbits.original = orbits.add({
        positions,
        width: 1.5,
        material: Material.fromType('PolylineDash', {
          color: Color.WHITE.withAlpha(0.6),
          dashLength: 16,
        }),
        show: true,
      });
    }

    // 添加变轨后轨道
    if (showAvoidance && avoidanceTrajectory.length > 0) {
      // 避让轨道（蓝色实线）
      const positions = trajectoryToPositions(avoidanceTrajectory);
      maneuverOrbits.avoidance = orbits.add({
        positions,
        width: 2,
        material: Material.fromType('Color', {
          color: Color.DODGERBLUE,
        }),
        show: true,
      });
    } else if (newTrajectory.length > 0) {
      // 变轨后轨道（绿色实线）
      const positions = trajectoryToPositions(newTrajectory);
      maneuverOrbits.new = orbits.add({
        positions,
        width: 2,
        material: Material.fromType('Color', {
          color: Color.LIME,
        }),
        show: true,
      });
    }

    // 添加碰撞点标记（红色闪烁点）
    collisionPredictions.forEach((collision) => {
      const pos = collision.primary_position_km;
      // 使用简化的地理位置估算
      const collisionPoint = points.add({
        position: Cartesian3.fromArray([pos[0] * 1000, pos[1] * 1000, pos[2] * 1000]),
        pixelSize: collision.risk_level === 'critical' ? 15 : 10,
        color: collision.risk_level === 'critical' ? Color.RED : Color.ORANGE,
        show: true,
        id: { type: 'collision', norad_id: collision.secondary_norad_id },
      });
      maneuverOrbits.collisionPoints.push(collisionPoint);
    });

  }, [isSimulating, originalTrajectory, newTrajectory, avoidanceTrajectory, showAvoidance, collisionPredictions, trajectoryToPositions]);

  return (
    <div className="globe-wrapper">
      <div ref={containerRef} className="globe-container" />
      {/* 空间环境可视化组件 */}
      <RadiationBelts viewer={viewerRef.current} />
      <SolarWind viewer={viewerRef.current} />
      <CosmicRays viewer={viewerRef.current} />
      <Magnetosphere viewer={viewerRef.current} />
      {/* 轨道高度比例尺 */}
      <OrbitAltitudeScale viewer={viewerRef.current} show={showAltitudeScale} />
      <div className="globe-controls">
        <label>
          <input
            type="checkbox"
            checked={showOrbits}
            onChange={(e) => setShowOrbits(e.target.checked)}
          />
          显示轨道
        </label>
        <label>
          <input
            type="checkbox"
            checked={showLighting}
            onChange={(e) => setShowLighting(e.target.checked)}
          />
          昼夜光照
        </label>
        <label>
          <input
            type="checkbox"
            checked={showTerrain}
            onChange={(e) => setShowTerrain(e.target.checked)}
            disabled={!terrainLoaded}
          />
          3D地形
        </label>
        <label>
          <input
            type="checkbox"
            checked={showLabels}
            onChange={(e) => setShowLabels(e.target.checked)}
          />
          行政区划
        </label>
        <label>
          <input
            type="checkbox"
            checked={showAltitudeScale}
            onChange={(e) => setShowAltitudeScale(e.target.checked)}
          />
          轨道高度
        </label>
        <label>
          <input
            type="checkbox"
            checked={showMagnetosphere}
            onChange={(e) => setShowMagnetosphere(e.target.checked)}
          />
          地磁层
        </label>
      </div>
    </div>
  );
};

export default GlobeView;
