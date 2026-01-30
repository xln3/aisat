/**
 * 变轨模拟状态管理 (Zustand)
 */
import { create } from 'zustand';
import type {
  ThrustParams,
  ThrustDirection,
  CollisionPrediction,
  ManeuverState,
} from '../types/maneuver';
import * as simulationApi from '../services/simulationApi';

interface ManeuverActions {
  // 设置目标卫星
  setSelectedSatellite: (noradId: number | null) => void;

  // 推力参数
  setThrustDirection: (direction: ThrustDirection) => void;
  setAcceleration: (value: number) => void;
  setBurnDuration: (value: number) => void;
  setThrustParams: (params: Partial<ThrustParams>) => void;

  // 变轨模拟
  startSimulation: () => Promise<void>;
  resetSimulation: () => void;

  // 碰撞检测
  checkCollisions: () => Promise<void>;

  // 避让
  generateAvoidance: (collision: CollisionPrediction) => Promise<void>;
  toggleAvoidanceView: () => void;
  clearAvoidance: () => void;

  // 错误处理
  clearError: () => void;
}

type ManeuverStore = ManeuverState & ManeuverActions;

const initialState: ManeuverState = {
  isSimulating: false,
  isLoading: false,
  error: null,

  selectedNoradId: null,

  thrustParams: {
    direction: 'prograde',
    acceleration_ms2: 0.1,  // 0.1 m/s²
    burn_duration_s: 60,    // 1分钟
  },

  originalTrajectory: [],
  newTrajectory: [],
  orbitalElementsBefore: null,
  orbitalElementsAfter: null,
  deltaV: 0,

  isCheckingCollisions: false,
  collisionPredictions: [],

  avoidanceManeuver: null,
  avoidanceTrajectory: [],
  showAvoidance: false,
};

export const useManeuverStore = create<ManeuverStore>((set, get) => ({
  ...initialState,

  setSelectedSatellite: (noradId) => {
    // 切换卫星时重置模拟状态
    set({
      selectedNoradId: noradId,
      isSimulating: false,
      originalTrajectory: [],
      newTrajectory: [],
      orbitalElementsBefore: null,
      orbitalElementsAfter: null,
      deltaV: 0,
      collisionPredictions: [],
      avoidanceManeuver: null,
      avoidanceTrajectory: [],
      showAvoidance: false,
      error: null,
    });
  },

  setThrustDirection: (direction) => {
    set((state) => ({
      thrustParams: { ...state.thrustParams, direction },
    }));
  },

  setAcceleration: (value) => {
    set((state) => ({
      thrustParams: { ...state.thrustParams, acceleration_ms2: value },
    }));
  },

  setBurnDuration: (value) => {
    set((state) => ({
      thrustParams: { ...state.thrustParams, burn_duration_s: value },
    }));
  },

  setThrustParams: (params) => {
    set((state) => ({
      thrustParams: { ...state.thrustParams, ...params },
    }));
  },

  startSimulation: async () => {
    const { selectedNoradId, thrustParams } = get();

    if (!selectedNoradId) {
      set({ error: '请先选择一颗卫星' });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const response = await simulationApi.simulateManeuver({
        norad_id: selectedNoradId,
        thrust_direction: thrustParams.direction,
        acceleration_ms2: thrustParams.acceleration_ms2,
        burn_duration_s: thrustParams.burn_duration_s,
      });

      set({
        isSimulating: true,
        isLoading: false,
        originalTrajectory: response.original_trajectory,
        newTrajectory: response.new_trajectory,
        orbitalElementsBefore: response.orbital_elements_before,
        orbitalElementsAfter: response.orbital_elements_after,
        deltaV: response.delta_v_ms,
        // 清除之前的碰撞和避让数据
        collisionPredictions: [],
        avoidanceManeuver: null,
        avoidanceTrajectory: [],
        showAvoidance: false,
      });
    } catch (e) {
      set({
        isLoading: false,
        error: (e as Error).message,
      });
    }
  },

  resetSimulation: () => {
    const { selectedNoradId } = get();
    set({
      ...initialState,
      selectedNoradId,
    });
  },

  checkCollisions: async () => {
    const { selectedNoradId, newTrajectory } = get();

    if (!selectedNoradId || newTrajectory.length === 0) {
      set({ error: '请先执行变轨模拟' });
      return;
    }

    set({ isCheckingCollisions: true, error: null });

    try {
      const response = await simulationApi.checkCollisions({
        primary_norad_id: selectedNoradId,
        trajectory_points: newTrajectory,
        check_window_hours: 24,
        altitude_filter_km: 200,
      });

      set({
        isCheckingCollisions: false,
        collisionPredictions: response.collisions,
      });
    } catch (e) {
      set({
        isCheckingCollisions: false,
        error: (e as Error).message,
      });
    }
  },

  generateAvoidance: async (collision) => {
    const { selectedNoradId } = get();

    if (!selectedNoradId) {
      set({ error: '无效的卫星选择' });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const response = await simulationApi.generateAvoidance({
        primary_norad_id: selectedNoradId,
        collision,
        safety_margin_km: 10,
      });

      set({
        isLoading: false,
        avoidanceManeuver: response.avoidance,
        avoidanceTrajectory: response.new_trajectory,
        showAvoidance: true,
      });
    } catch (e) {
      set({
        isLoading: false,
        error: (e as Error).message,
      });
    }
  },

  toggleAvoidanceView: () => {
    set((state) => ({ showAvoidance: !state.showAvoidance }));
  },

  clearAvoidance: () => {
    set({
      avoidanceManeuver: null,
      avoidanceTrajectory: [],
      showAvoidance: false,
    });
  },

  clearError: () => set({ error: null }),
}));
