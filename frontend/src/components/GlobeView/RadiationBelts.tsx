/**
 * 范艾伦辐射带可视化组件
 * 使用 Cesium Entity 绘制内带和外带的椭球体
 */
import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';

interface RadiationBeltsProps {
  viewer: Cesium.Viewer | null;
}

// 地球半径（米）
const EARTH_RADIUS = 6371000;

// 内辐射带参数（1000-6000 km）
const INNER_BELT = {
  minAltitude: 1000000,   // 1000 km
  maxAltitude: 6000000,   // 6000 km
  color: Cesium.Color.ORANGE.withAlpha(0.15),
};

// 外辐射带参数（15000-25000 km）
const OUTER_BELT = {
  minAltitude: 15000000,  // 15000 km
  maxAltitude: 25000000,  // 25000 km
  color: Cesium.Color.CYAN.withAlpha(0.1),
};

export const RadiationBelts: React.FC<RadiationBeltsProps> = ({ viewer }) => {
  const innerBeltEntityRef = useRef<Cesium.Entity | null>(null);
  const outerBeltEntityRef = useRef<Cesium.Entity | null>(null);

  const { showInnerBelt, showOuterBelt, beltOpacity } = useSpaceEnvironmentStore();

  // 创建辐射带实体
  useEffect(() => {
    if (!viewer) return;

    // 创建内辐射带 - 使用椭球体，极地方向压缩模拟磁场形态
    const innerRadii = new Cesium.Cartesian3(
      EARTH_RADIUS + (INNER_BELT.minAltitude + INNER_BELT.maxAltitude) / 2,
      EARTH_RADIUS + (INNER_BELT.minAltitude + INNER_BELT.maxAltitude) / 2,
      EARTH_RADIUS + (INNER_BELT.minAltitude + INNER_BELT.maxAltitude) / 2 * 0.7  // 极地压缩
    );

    innerBeltEntityRef.current = viewer.entities.add({
      name: '内辐射带',
      position: Cesium.Cartesian3.ZERO,
      ellipsoid: {
        radii: innerRadii,
        material: INNER_BELT.color,
        outline: false,
        slicePartitions: 64,
        stackPartitions: 64,
      },
      show: false,
    });

    // 创建外辐射带
    const outerRadii = new Cesium.Cartesian3(
      EARTH_RADIUS + (OUTER_BELT.minAltitude + OUTER_BELT.maxAltitude) / 2,
      EARTH_RADIUS + (OUTER_BELT.minAltitude + OUTER_BELT.maxAltitude) / 2,
      EARTH_RADIUS + (OUTER_BELT.minAltitude + OUTER_BELT.maxAltitude) / 2 * 0.6  // 极地压缩更明显
    );

    outerBeltEntityRef.current = viewer.entities.add({
      name: '外辐射带',
      position: Cesium.Cartesian3.ZERO,
      ellipsoid: {
        radii: outerRadii,
        material: OUTER_BELT.color,
        outline: false,
        slicePartitions: 64,
        stackPartitions: 64,
      },
      show: false,
    });

    return () => {
      if (viewer && !viewer.isDestroyed()) {
        if (innerBeltEntityRef.current && viewer.entities.contains(innerBeltEntityRef.current)) {
          viewer.entities.remove(innerBeltEntityRef.current);
        }
        if (outerBeltEntityRef.current && viewer.entities.contains(outerBeltEntityRef.current)) {
          viewer.entities.remove(outerBeltEntityRef.current);
        }
      }
      innerBeltEntityRef.current = null;
      outerBeltEntityRef.current = null;
    };
  }, [viewer]);

  // 更新可见性
  useEffect(() => {
    if (innerBeltEntityRef.current) {
      innerBeltEntityRef.current.show = showInnerBelt;
    }
  }, [showInnerBelt]);

  useEffect(() => {
    if (outerBeltEntityRef.current) {
      outerBeltEntityRef.current.show = showOuterBelt;
    }
  }, [showOuterBelt]);

  // 更新透明度
  useEffect(() => {
    if (innerBeltEntityRef.current?.ellipsoid) {
      (innerBeltEntityRef.current.ellipsoid.material as Cesium.ColorMaterialProperty) =
        new Cesium.ColorMaterialProperty(Cesium.Color.ORANGE.withAlpha(beltOpacity * 0.5));
    }
    if (outerBeltEntityRef.current?.ellipsoid) {
      (outerBeltEntityRef.current.ellipsoid.material as Cesium.ColorMaterialProperty) =
        new Cesium.ColorMaterialProperty(Cesium.Color.CYAN.withAlpha(beltOpacity * 0.35));
    }
  }, [beltOpacity]);

  return null;
};

export default RadiationBelts;
