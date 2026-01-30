/**
 * 时间控制状态管理
 */
import { create } from 'zustand';

export type TimeMode = 'realtime' | 'simulation';

// 目标帧率和帧间隔
const TARGET_FPS = 60;
const FRAME_INTERVAL = 1000 / TARGET_FPS; // ~16.67ms

interface TimeControlState {
  mode: TimeMode;
  simulationTime: Date;
  multiplier: number;
  isPaused: boolean;
  lastTickTime: number; // 用于计算真实经过的时间

  setMode: (mode: TimeMode) => void;
  setMultiplier: (m: number) => void;
  jumpToTime: (date: Date) => void;
  tick: (deltaMs?: number) => void; // 支持传入真实经过的毫秒数
  togglePause: () => void;
  reset: () => void;
  getCurrentTime: () => Date;
  getFrameInterval: () => number;
}

export const useTimeControlStore = create<TimeControlState>((set, get) => ({
  mode: 'realtime',
  simulationTime: new Date(),
  multiplier: 1,
  isPaused: false,
  lastTickTime: Date.now(),

  setMode: (mode: TimeMode) => {
    if (mode === 'simulation') {
      set({ mode, simulationTime: new Date(), isPaused: false, lastTickTime: Date.now() });
    } else {
      set({ mode: 'realtime', isPaused: false });
    }
  },

  setMultiplier: (multiplier: number) => set({ multiplier }),

  jumpToTime: (date: Date) => set({ simulationTime: date, lastTickTime: Date.now() }),

  tick: (deltaMs?: number) => {
    const { mode, isPaused, multiplier, simulationTime, lastTickTime } = get();
    if (mode === 'simulation' && !isPaused) {
      const now = Date.now();
      // 使用真实经过的时间来计算模拟时间增量，确保时间推进平滑
      const realDelta = deltaMs ?? (now - lastTickTime);
      // 模拟时间增量 = 真实时间增量 * 倍速
      const simDelta = realDelta * multiplier;
      set({
        simulationTime: new Date(simulationTime.getTime() + simDelta),
        lastTickTime: now,
      });
    }
  },

  togglePause: () => set((state) => ({
    isPaused: !state.isPaused,
    lastTickTime: Date.now(), // 暂停/恢复时重置lastTickTime
  })),

  reset: () => set({
    mode: 'realtime',
    simulationTime: new Date(),
    multiplier: 1,
    isPaused: false,
    lastTickTime: Date.now(),
  }),

  getCurrentTime: () => {
    const { mode, simulationTime } = get();
    return mode === 'realtime' ? new Date() : simulationTime;
  },

  getFrameInterval: () => FRAME_INTERVAL,
}));
