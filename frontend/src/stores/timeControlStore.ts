/**
 * 时间控制状态管理
 */
import { create } from 'zustand';

export type TimeMode = 'realtime' | 'simulation';

interface TimeControlState {
  mode: TimeMode;
  simulationTime: Date;
  multiplier: number;
  isPaused: boolean;

  setMode: (mode: TimeMode) => void;
  setMultiplier: (m: number) => void;
  jumpToTime: (date: Date) => void;
  tick: () => void;
  togglePause: () => void;
  reset: () => void;
  getCurrentTime: () => Date;
}

export const useTimeControlStore = create<TimeControlState>((set, get) => ({
  mode: 'realtime',
  simulationTime: new Date(),
  multiplier: 1,
  isPaused: false,

  setMode: (mode: TimeMode) => {
    if (mode === 'simulation') {
      set({ mode, simulationTime: new Date(), isPaused: false });
    } else {
      set({ mode: 'realtime', isPaused: false });
    }
  },

  setMultiplier: (multiplier: number) => set({ multiplier }),

  jumpToTime: (date: Date) => set({ simulationTime: date }),

  tick: () => {
    const { mode, isPaused, multiplier, simulationTime } = get();
    if (mode === 'simulation' && !isPaused) {
      const delta = multiplier * 1000;
      set({ simulationTime: new Date(simulationTime.getTime() + delta) });
    }
  },

  togglePause: () => set((state) => ({ isPaused: !state.isPaused })),

  reset: () => set({
    mode: 'realtime',
    simulationTime: new Date(),
    multiplier: 1,
    isPaused: false,
  }),

  getCurrentTime: () => {
    const { mode, simulationTime } = get();
    return mode === 'realtime' ? new Date() : simulationTime;
  },
}));
