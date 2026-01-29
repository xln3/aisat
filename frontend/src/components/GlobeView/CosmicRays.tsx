/**
 * 深空宇宙射线可视化组件
 * 使用 PointPrimitiveCollection 实现粒子从各方向向地球移动的效果
 */
import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';

interface CosmicRaysProps {
  viewer: Cesium.Viewer | null;
}

// 粒子配置
const PARTICLE_COUNT = 400;
const SPAWN_DISTANCE = 80000000;     // 80,000 km 生成距离
const DESPAWN_DISTANCE = 8000000;    // 8,000 km 消失距离（接近地球大气层）
const MIN_SPEED = 200000;            // 200 km/s
const MAX_SPEED = 800000;            // 800 km/s

interface CosmicRayParticle {
  point: Cesium.PointPrimitive;
  position: Cesium.Cartesian3;
  velocity: Cesium.Cartesian3;
  speed: number;
}

export const CosmicRays: React.FC<CosmicRaysProps> = ({ viewer }) => {
  const pointCollectionRef = useRef<Cesium.PointPrimitiveCollection | null>(null);
  const particlesRef = useRef<CosmicRayParticle[]>([]);
  const animationFrameRef = useRef<number>(0);

  const { showCosmicRays } = useSpaceEnvironmentStore();

  // 生成随机球面上的点
  const randomSpherePoint = (radius: number): Cesium.Cartesian3 => {
    const theta = Math.random() * 2 * Math.PI;
    const phi = Math.acos(2 * Math.random() - 1);
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);
    return new Cesium.Cartesian3(x, y, z);
  };

  // 重置粒子到远处
  const resetParticle = (particle: CosmicRayParticle) => {
    // 在远处球面上随机生成新位置
    const newPosition = randomSpherePoint(SPAWN_DISTANCE);
    particle.position = newPosition;

    // 速度方向指向地球中心（加入一些随机扰动）
    const direction = Cesium.Cartesian3.normalize(
      Cesium.Cartesian3.negate(newPosition, new Cesium.Cartesian3()),
      new Cesium.Cartesian3()
    );
    // 添加随机扰动
    direction.x += (Math.random() - 0.5) * 0.2;
    direction.y += (Math.random() - 0.5) * 0.2;
    direction.z += (Math.random() - 0.5) * 0.2;
    Cesium.Cartesian3.normalize(direction, direction);

    particle.speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
    Cesium.Cartesian3.multiplyByScalar(direction, particle.speed, particle.velocity);

    // 更新点位置
    particle.point.position = newPosition;
  };

  useEffect(() => {
    if (!viewer) return;

    if (!showCosmicRays) {
      // 隐藏时清理
      if (pointCollectionRef.current && !viewer.isDestroyed()) {
        viewer.scene.primitives.remove(pointCollectionRef.current);
        pointCollectionRef.current = null;
      }
      particlesRef.current = [];
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }

    // 创建点集合
    const pointCollection = new Cesium.PointPrimitiveCollection();
    viewer.scene.primitives.add(pointCollection);
    pointCollectionRef.current = pointCollection;

    // 初始化粒子
    const particles: CosmicRayParticle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // 随机分布在生成距离和消失距离之间（初始化时分散开）
      const initialDistance = DESPAWN_DISTANCE + Math.random() * (SPAWN_DISTANCE - DESPAWN_DISTANCE);
      const position = randomSpherePoint(initialDistance);

      // 速度方向指向地球
      const direction = Cesium.Cartesian3.normalize(
        Cesium.Cartesian3.negate(position, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
      );
      const speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
      const velocity = Cesium.Cartesian3.multiplyByScalar(
        direction,
        speed,
        new Cesium.Cartesian3()
      );

      // 根据能量（速度）设置颜色和大小
      const energyFactor = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
      const color = Cesium.Color.lerp(
        Cesium.Color.WHITE.withAlpha(0.4),
        Cesium.Color.AQUA.withAlpha(0.8),
        energyFactor,
        new Cesium.Color()
      );

      const point = pointCollection.add({
        position: position,
        pixelSize: 2 + energyFactor * 3,
        color: color,
        show: true,
      });

      particles.push({
        point,
        position: position.clone(),
        velocity,
        speed,
      });
    }
    particlesRef.current = particles;

    // 动画循环
    let lastTime = performance.now();
    const animate = (timestamp: number) => {
      const dt = (timestamp - lastTime) / 1000; // 转换为秒
      lastTime = timestamp;

      // 限制 dt 防止帧率过低时粒子跳跃太远
      const clampedDt = Math.min(dt, 0.1);

      particles.forEach((particle) => {
        // 更新位置
        const displacement = Cesium.Cartesian3.multiplyByScalar(
          particle.velocity,
          clampedDt,
          new Cesium.Cartesian3()
        );
        Cesium.Cartesian3.add(particle.position, displacement, particle.position);

        // 检查是否到达地球附近
        const distance = Cesium.Cartesian3.magnitude(particle.position);
        if (distance < DESPAWN_DISTANCE) {
          resetParticle(particle);
        } else {
          particle.point.position = particle.position;
        }
      });

      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (viewer && !viewer.isDestroyed()) {
        if (pointCollectionRef.current && viewer.scene.primitives.contains(pointCollectionRef.current)) {
          viewer.scene.primitives.remove(pointCollectionRef.current);
        }
      }
      pointCollectionRef.current = null;
      particlesRef.current = [];
    };
  }, [viewer, showCosmicRays]);

  return null;
};

export default CosmicRays;
