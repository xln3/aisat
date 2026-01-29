/**
 * 空间环境状态管理 (Zustand)
 * 管理范艾伦辐射带、太阳风、宇宙射线的显示状态
 */
import { create } from 'zustand';

export interface SolarWindData {
  speed: number;       // km/s
  density: number;     // particles/cm³
  temperature: number; // K
  timestamp: string;
}

export interface KpIndexData {
  kpIndex: number;     // 0-9 planetary K-index
  timestamp: string;
}

interface SpaceEnvironmentState {
  // 范艾伦辐射带
  showInnerBelt: boolean;
  showOuterBelt: boolean;
  beltOpacity: number;

  // 太阳风
  showSolarWind: boolean;
  solarWindData: SolarWindData | null;
  kpIndexData: KpIndexData | null;
  solarWindLoading: boolean;

  // 宇宙射线
  showCosmicRays: boolean;

  // Actions
  setShowInnerBelt: (show: boolean) => void;
  setShowOuterBelt: (show: boolean) => void;
  setBeltOpacity: (opacity: number) => void;
  setShowSolarWind: (show: boolean) => void;
  setSolarWindData: (data: SolarWindData | null) => void;
  setKpIndexData: (data: KpIndexData | null) => void;
  setSolarWindLoading: (loading: boolean) => void;
  setShowCosmicRays: (show: boolean) => void;
}

export const useSpaceEnvironmentStore = create<SpaceEnvironmentState>((set) => ({
  // 初始状态 - 默认关闭所有效果
  showInnerBelt: false,
  showOuterBelt: false,
  beltOpacity: 0.3,

  showSolarWind: false,
  solarWindData: null,
  kpIndexData: null,
  solarWindLoading: false,

  showCosmicRays: false,

  // Actions
  setShowInnerBelt: (show) => set({ showInnerBelt: show }),
  setShowOuterBelt: (show) => set({ showOuterBelt: show }),
  setBeltOpacity: (opacity) => set({ beltOpacity: opacity }),
  setShowSolarWind: (show) => set({ showSolarWind: show }),
  setSolarWindData: (data) => set({ solarWindData: data }),
  setKpIndexData: (data) => set({ kpIndexData: data }),
  setSolarWindLoading: (loading) => set({ solarWindLoading: loading }),
  setShowCosmicRays: (show) => set({ showCosmicRays: show }),
}));
