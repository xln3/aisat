/**
 * 卫星状态管理 (Zustand)
 */
import { create } from 'zustand';
import type {
  Satellite,
  SatellitePosition,
  Constellation,
  Source,
  Stats,
  ViewMode,
  Filters,
  SatelliteEvent,
} from '../types/satellite';
import * as api from '../services/api';

interface SatelliteState {
  // 数据
  satellites: Satellite[];
  positions: Map<number, SatellitePosition>;
  constellations: Constellation[];
  sources: Source[];
  stats: Stats | null;

  // 选中状态
  selectedSatelliteId: string | null;
  selectedSatellite: Satellite | null;
  selectedEvents: SatelliteEvent[];

  // 视图状态
  viewMode: ViewMode;
  filters: Filters;
  searchQuery: string;
  searchResults: Satellite[];

  // UI 状态
  leftSiderCollapsed: boolean;
  rightSiderCollapsed: boolean;

  // 加载状态
  loading: boolean;
  error: string | null;

  // Actions
  loadSatellites: (params?: api.ListSatellitesParams) => Promise<void>;
  loadSpecialSatellites: () => Promise<void>;
  loadConstellations: () => Promise<void>;
  loadSources: () => Promise<void>;
  loadStats: () => Promise<void>;

  selectSatellite: (id: string | null) => Promise<void>;
  selectSatelliteByNorad: (noradId: number) => Promise<void>;

  loadPositions: (limit?: number) => Promise<void>;
  updatePositions: (positions: SatellitePosition[]) => void;

  setViewMode: (mode: Partial<ViewMode>) => void;
  setFilters: (filters: Partial<Filters>) => void;
  search: (query: string) => void;

  toggleLeftSider: () => void;
  toggleRightSider: () => void;

  clearError: () => void;
}

export const useSatelliteStore = create<SatelliteState>((set, get) => ({
  // 初始数据
  satellites: [],
  positions: new Map(),
  constellations: [],
  sources: [],
  stats: null,

  selectedSatelliteId: null,
  selectedSatellite: null,
  selectedEvents: [],

  viewMode: {
    dimension: '3d',
    displayMode: 'all',  // 默认显示所有卫星
  },

  filters: {
    constellations: [],
    highlightSpecial: true,
    altitudeRange: [0, 50000],
    showInactive: false,
  },

  searchQuery: '',
  searchResults: [],

  leftSiderCollapsed: false,
  rightSiderCollapsed: false,

  loading: false,
  error: null,

  // 加载卫星列表
  loadSatellites: async (params = {}) => {
    set({ loading: true, error: null });
    try {
      const response = await api.listSatellites(params);
      set({ satellites: response.items, loading: false });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  // 加载特种卫星
  loadSpecialSatellites: async () => {
    set({ loading: true, error: null });
    try {
      const satellites = await api.getSpecialSatellites();
      set({ satellites, loading: false });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  // 加载星座列表
  loadConstellations: async () => {
    try {
      const constellations = await api.getConstellations();
      set({ constellations });
    } catch (e) {
      console.error('Failed to load constellations:', e);
    }
  },

  // 加载信源列表
  loadSources: async () => {
    try {
      const sources = await api.listSources();
      set({ sources });
    } catch (e) {
      console.error('Failed to load sources:', e);
    }
  },

  // 加载统计数据
  loadStats: async () => {
    try {
      const stats = await api.getStats();
      set({ stats });
    } catch (e) {
      console.error('Failed to load stats:', e);
    }
  },

  // 选择卫星
  selectSatellite: async (id: string | null) => {
    if (!id) {
      set({ selectedSatelliteId: null, selectedSatellite: null, selectedEvents: [] });
      return;
    }

    set({ selectedSatelliteId: id });
    try {
      const [satellite, events] = await Promise.all([
        api.getSatellite(id),
        api.getSatelliteEvents(id),
      ]);
      set({ selectedSatellite: satellite, selectedEvents: events });
    } catch (e) {
      console.error('Failed to load satellite details:', e);
    }
  },

  // 通过 NORAD ID 选择卫星
  selectSatelliteByNorad: async (noradId: number) => {
    try {
      const satellite = await api.getSatelliteByNorad(noradId);
      const events = await api.getSatelliteEvents(satellite.id);
      set({
        selectedSatelliteId: satellite.id,
        selectedSatellite: satellite,
        selectedEvents: events,
      });
    } catch (e) {
      console.error('Failed to load satellite by NORAD:', e);
    }
  },

  // 加载位置数据
  loadPositions: async (limit = 10000) => {
    try {
      const response = await api.getBatchPositions({ limit });
      set((state) => {
        const newMap = new Map(state.positions);
        response.positions.forEach((pos) => {
          newMap.set(pos.norad_id, pos);
        });
        return { positions: newMap };
      });
    } catch (e) {
      console.error('Failed to load positions:', e);
    }
  },

  // 更新位置数据
  updatePositions: (positions: SatellitePosition[]) => {
    set((state) => {
      const newMap = new Map(state.positions);
      positions.forEach((pos) => {
        newMap.set(pos.norad_id, pos);
      });
      return { positions: newMap };
    });
  },

  // 设置视图模式
  setViewMode: (mode: Partial<ViewMode>) => {
    set((state) => ({
      viewMode: { ...state.viewMode, ...mode },
    }));
  },

  // 设置筛选条件
  setFilters: (filters: Partial<Filters>) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
    }));
  },

  // 搜索
  search: (query: string) => {
    const { satellites } = get();
    const q = query.toLowerCase().trim();

    if (!q) {
      set({ searchQuery: '', searchResults: [] });
      return;
    }

    const results = satellites.filter(
      (sat) =>
        sat.name.toLowerCase().includes(q) ||
        sat.norad_id.toString().includes(q) ||
        sat.constellation?.toLowerCase().includes(q) ||
        sat.operator?.toLowerCase().includes(q)
    );

    set({ searchQuery: query, searchResults: results.slice(0, 20) });
  },

  // UI 控制
  toggleLeftSider: () => set((state) => ({ leftSiderCollapsed: !state.leftSiderCollapsed })),
  toggleRightSider: () => set((state) => ({ rightSiderCollapsed: !state.rightSiderCollapsed })),

  // 清除错误
  clearError: () => set({ error: null }),
}));
