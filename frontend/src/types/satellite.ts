/**
 * 卫星相关类型定义
 */

export interface Satellite {
  id: string;
  norad_id: number;
  name: string;
  intl_designator?: string;
  satellite_type?: string;
  is_special: boolean;
  special_tags?: string[];
  mass_kg?: number;
  size_m?: string;
  operator?: string;
  country_code?: string;
  launch_date?: string;
  decay_date?: string;
  status: 'active' | 'inactive' | 'decayed' | 'unknown';
  constellation?: string;
  orbit_type?: 'LEO' | 'MEO' | 'GEO' | 'HEO';
  apogee_km?: number;
  perigee_km?: number;
  inclination_deg?: number;
  period_min?: number;
  tle_line1?: string;
  tle_line2?: string;
  tle_epoch?: string;
  satnogs_id?: string;
  extra_data?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SatellitePosition {
  norad_id: number;
  latitude: number;
  longitude: number;
  altitude_km: number;
  velocity_km_s?: number;
}

export interface BatchPositions {
  timestamp: string;
  positions: SatellitePosition[];
}

export interface Constellation {
  id: string;
  name: string;
  operator?: string;
  country_code?: string;
  satellite_count: number;
  description?: string;
  orbit_type?: 'LEO' | 'MEO' | 'GEO';
}

export interface Source {
  id: string;
  name: string;
  type: 'api' | 'website' | 'academic' | 'ai_search';
  url?: string;
  reliability: 'official' | 'high' | 'academic' | 'community' | 'aggregator';
  description?: string;
  update_frequency?: string;
  requires_auth: boolean;
  is_active: boolean;
}

export interface SatelliteEvent {
  id: string;
  satellite_id?: string;
  event_type: 'news' | 'status_change' | 'mission_update' | 'launch' | 'anomaly' | 'maneuver' | 'tle_update';
  title?: string;
  description?: string;
  content?: string;
  summary?: string;
  source_id?: string;
  source_url?: string;
  source_name?: string;
  extracted_data?: Record<string, unknown>;
  confidence_score: number;
  review_status: 'pending' | 'verified' | 'rejected' | 'flagged';
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  event_date?: string;
  created_at: string;
  // 关联数据
  satellite_name?: string;
  norad_id?: number;
  source_display_name?: string;
  source_reliability?: string;
}

export interface EventReview {
  id: string;
  event_id: string;
  reviewer: string;
  action: 'verify' | 'reject' | 'flag' | 'unflag';
  previous_status?: string;
  new_status?: string;
  notes?: string;
  created_at: string;
}

export interface Stats {
  total_satellites: number;
  special_satellites: number;
  active_satellites: number;
  total_events: number;
  pending_reviews: number;
  verified_events: number;
  sources_count: number;
}

// 列表响应类型
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// 视图状态类型
export type ViewDimension = '3d' | '2d';
export type DisplayMode = 'minimal' | 'special' | 'constellation' | 'all';

export interface ViewMode {
  dimension: ViewDimension;
  displayMode: DisplayMode;
}

export interface Filters {
  constellations: string[];
  highlightSpecial: boolean;
  altitudeRange: [number, number];
  showInactive: boolean;
}

// WebSocket 消息类型
export interface PositionUpdateMessage {
  type: 'position_update';
  timestamp: string;
  positions: SatellitePosition[];
}

export type WebSocketMessage = PositionUpdateMessage;
