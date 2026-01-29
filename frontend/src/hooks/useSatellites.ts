/**
 * 卫星数据相关 Hooks
 */
import { useEffect, useCallback, useState } from 'react';
import { useSatelliteStore } from '../stores/satelliteStore';
import * as api from '../services/api';

/**
 * 加载并管理卫星数据
 */
export function useSatellites() {
  const {
    satellites,
    loading,
    error,
    loadSatellites,
    loadSpecialSatellites,
    clearError,
  } = useSatelliteStore();

  // 初始加载
  useEffect(() => {
    if (satellites.length === 0) {
      loadSatellites({ page_size: 500 });
    }
  }, [satellites.length, loadSatellites]);

  const refresh = useCallback(() => {
    loadSatellites({ page_size: 500 });
  }, [loadSatellites]);

  const loadSpecial = useCallback(() => {
    loadSpecialSatellites();
  }, [loadSpecialSatellites]);

  return {
    satellites,
    loading,
    error,
    refresh,
    loadSpecial,
    clearError,
  };
}

/**
 * 获取单颗卫星位置
 */
export function useSatellitePosition(noradId: number | null) {
  const { positions } = useSatelliteStore();

  if (!noradId) {
    return null;
  }

  return positions.get(noradId) || null;
}

/**
 * 获取卫星轨道数据
 */
export function useSatelliteOrbit(noradId: number | null) {
  const [orbit, setOrbit] = useState<{
    path: Array<{ time: string; latitude: number; longitude: number; altitude_km: number }>;
    orbital_parameters: Record<string, number>;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!noradId) {
      setOrbit(null);
      return;
    }

    const fetchOrbit = async () => {
      setLoading(true);
      try {
        const data = await api.getSatelliteOrbit(noradId);
        setOrbit(data);
      } catch (e) {
        console.error('Failed to fetch orbit:', e);
      } finally {
        setLoading(false);
      }
    };

    fetchOrbit();
  }, [noradId]);

  return { orbit, loading };
}
