/**
 * 太阳风可视化组件
 * 使用 Cesium ParticleSystem 从太阳方向向地球发射粒子流
 */
import { useEffect, useRef, useCallback } from 'react';
import * as Cesium from 'cesium';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';

interface SolarWindProps {
  viewer: Cesium.Viewer | null;
}

// 粒子系统参数
const PARTICLE_CONFIG = {
  image: undefined,  // 使用默认粒子
  startColor: new Cesium.Color(1.0, 0.9, 0.3, 0.8),
  endColor: new Cesium.Color(1.0, 0.5, 0.0, 0.0),
  startScale: 2.0,
  endScale: 0.5,
  minimumParticleLife: 3.0,
  maximumParticleLife: 8.0,
  minimumSpeed: 500000,    // m/s (根据真实太阳风速度缩放)
  maximumSpeed: 1000000,
  emissionRate: 50,
  particleSize: 15.0,
};

// 太阳距离地球的模拟距离（用于可视化效果，非真实距离）
const SUN_VISUAL_DISTANCE = 50000000; // 50,000 km

export const SolarWind: React.FC<SolarWindProps> = ({ viewer }) => {
  const particleSystemRef = useRef<Cesium.ParticleSystem | null>(null);
  const emitterEntityRef = useRef<Cesium.Entity | null>(null);
  const animationFrameRef = useRef<number>(0);

  const { showSolarWind, solarWindData } = useSpaceEnvironmentStore();

  // 获取太阳方向（基于当前时间计算太阳位置）
  const getSunDirection = useCallback((viewer: Cesium.Viewer): Cesium.Cartesian3 => {
    const sunPosition = Cesium.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(
      viewer.clock.currentTime
    );
    // 归一化并缩放到可视化距离
    const direction = Cesium.Cartesian3.normalize(sunPosition, new Cesium.Cartesian3());
    return Cesium.Cartesian3.multiplyByScalar(direction, SUN_VISUAL_DISTANCE, new Cesium.Cartesian3());
  }, []);

  // 创建粒子系统
  useEffect(() => {
    if (!viewer || !showSolarWind) {
      // 清理现有粒子系统
      if (particleSystemRef.current && viewer && !viewer.isDestroyed()) {
        viewer.scene.primitives.remove(particleSystemRef.current);
        particleSystemRef.current = null;
      }
      if (emitterEntityRef.current && viewer && !viewer.isDestroyed()) {
        viewer.entities.remove(emitterEntityRef.current);
        emitterEntityRef.current = null;
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }

    // 创建发射器位置实体（跟踪太阳方向）
    const sunPosition = getSunDirection(viewer);
    emitterEntityRef.current = viewer.entities.add({
      position: sunPosition,
    });

    // 根据太阳风数据调整粒子参数
    const speedMultiplier = solarWindData ? solarWindData.speed / 400 : 1; // 400 km/s 是平均太阳风速度
    const densityMultiplier = solarWindData ? solarWindData.density / 5 : 1;  // 5 particles/cm³ 是平均密度

    // 创建粒子系统
    const particleSystem = new Cesium.ParticleSystem({
      modelMatrix: Cesium.Transforms.eastNorthUpToFixedFrame(sunPosition),
      emitter: new Cesium.ConeEmitter(Cesium.Math.toRadians(15)), // 锥形发射器
      startColor: PARTICLE_CONFIG.startColor,
      endColor: PARTICLE_CONFIG.endColor,
      startScale: PARTICLE_CONFIG.startScale,
      endScale: PARTICLE_CONFIG.endScale,
      minimumParticleLife: PARTICLE_CONFIG.minimumParticleLife / speedMultiplier,
      maximumParticleLife: PARTICLE_CONFIG.maximumParticleLife / speedMultiplier,
      minimumSpeed: PARTICLE_CONFIG.minimumSpeed * speedMultiplier,
      maximumSpeed: PARTICLE_CONFIG.maximumSpeed * speedMultiplier,
      emissionRate: PARTICLE_CONFIG.emissionRate * densityMultiplier,
      imageSize: new Cesium.Cartesian2(
        PARTICLE_CONFIG.particleSize,
        PARTICLE_CONFIG.particleSize
      ),
      lifetime: 16.0,
      loop: true,
      sizeInMeters: true,
      // 粒子更新回调 - 让粒子向地球方向移动
      updateCallback: (particle: Cesium.Particle, _dt: number) => {
        // 粒子速度方向指向地球中心
        const direction = Cesium.Cartesian3.normalize(
          Cesium.Cartesian3.negate(particle.position, new Cesium.Cartesian3()),
          new Cesium.Cartesian3()
        );
        const speed = Cesium.Cartesian3.magnitude(particle.velocity);
        Cesium.Cartesian3.multiplyByScalar(direction, speed, particle.velocity);
      },
    });

    viewer.scene.primitives.add(particleSystem);
    particleSystemRef.current = particleSystem;

    // 动画循环 - 更新发射器位置跟踪太阳
    const animate = () => {
      if (!viewer || !particleSystemRef.current) return;

      const newSunPosition = getSunDirection(viewer);
      particleSystemRef.current.modelMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(newSunPosition);

      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (viewer && !viewer.isDestroyed()) {
        if (particleSystemRef.current && viewer.scene.primitives.contains(particleSystemRef.current)) {
          viewer.scene.primitives.remove(particleSystemRef.current);
        }
        if (emitterEntityRef.current && viewer.entities.contains(emitterEntityRef.current)) {
          viewer.entities.remove(emitterEntityRef.current);
        }
      }
      particleSystemRef.current = null;
      emitterEntityRef.current = null;
    };
  }, [viewer, showSolarWind, solarWindData, getSunDirection]);

  return null;
};

export default SolarWind;
