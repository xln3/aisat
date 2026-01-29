/**
 * API 服务层
 */
import type {
  Satellite,
  SatellitePosition,
  BatchPositions,
  Constellation,
  Source,
  SatelliteEvent,
  EventReview,
  Stats,
  PaginatedResponse,
} from '../types/satellite';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

// ============= 卫星 API =============

export interface ListSatellitesParams {
  page?: number;
  page_size?: number;
  search?: string;
  constellation?: string;
  is_special?: boolean;
  status?: string;
  country_code?: string;
  satellite_type?: string;
}

export async function listSatellites(
  params: ListSatellitesParams = {}
): Promise<PaginatedResponse<Satellite>> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  return fetchJson(`${API_BASE}/satellites?${searchParams}`);
}

export async function getSpecialSatellites(limit = 100): Promise<Satellite[]> {
  return fetchJson(`${API_BASE}/satellites/special?limit=${limit}`);
}

export async function getSatellite(id: string): Promise<Satellite> {
  return fetchJson(`${API_BASE}/satellites/${id}`);
}

export async function getSatelliteByNorad(noradId: number): Promise<Satellite> {
  return fetchJson(`${API_BASE}/satellites/norad/${noradId}`);
}

export async function getConstellations(): Promise<Constellation[]> {
  return fetchJson(`${API_BASE}/satellites/constellations`);
}

// ============= 位置 API =============

export async function getBatchPositions(params: {
  constellation?: string;
  is_special?: boolean;
  limit?: number;
}): Promise<BatchPositions> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      searchParams.append(key, String(value));
    }
  });
  return fetchJson(`${API_BASE}/positions/batch?${searchParams}`);
}

export async function getSpecialPositions(): Promise<BatchPositions> {
  return fetchJson(`${API_BASE}/positions/special`);
}

export async function getSatellitePosition(noradId: number): Promise<SatellitePosition> {
  return fetchJson(`${API_BASE}/positions/${noradId}`);
}

export async function getSatelliteOrbit(
  noradId: number,
  periods = 1.5,
  points = 100
): Promise<{
  norad_id: number;
  name: string;
  orbital_parameters: Record<string, number>;
  path: Array<{ time: string } & SatellitePosition>;
}> {
  return fetchJson(
    `${API_BASE}/positions/${noradId}/orbit?periods=${periods}&points=${points}`
  );
}

// ============= 事件 API =============

export interface ListEventsParams {
  page?: number;
  page_size?: number;
  satellite_id?: string;
  event_type?: string;
  review_status?: string;
  source_id?: string;
}

export async function listEvents(
  params: ListEventsParams = {}
): Promise<PaginatedResponse<SatelliteEvent>> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  return fetchJson(`${API_BASE}/events?${searchParams}`);
}

export async function getPendingEvents(limit = 50): Promise<SatelliteEvent[]> {
  return fetchJson(`${API_BASE}/events/pending?limit=${limit}`);
}

export async function getEvent(id: string): Promise<SatelliteEvent> {
  return fetchJson(`${API_BASE}/events/${id}`);
}

export async function getSatelliteEvents(
  satelliteId: string,
  limit = 50
): Promise<SatelliteEvent[]> {
  return fetchJson(`${API_BASE}/events/satellite/${satelliteId}?limit=${limit}`);
}

export async function reviewEvent(
  eventId: string,
  data: { action: string; notes?: string; reviewer: string }
): Promise<EventReview> {
  return fetchJson(`${API_BASE}/events/${eventId}/review`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getEventReviews(eventId: string): Promise<EventReview[]> {
  return fetchJson(`${API_BASE}/events/${eventId}/reviews`);
}

// ============= 信源 API =============

export async function listSources(): Promise<Source[]> {
  return fetchJson(`${API_BASE}/sources`);
}

export async function getSourcesByType(type: string): Promise<Source[]> {
  return fetchJson(`${API_BASE}/sources/by-type/${type}`);
}

export async function getSourcesByReliability(reliability: string): Promise<Source[]> {
  return fetchJson(`${API_BASE}/sources/by-reliability/${reliability}`);
}

export async function getSource(id: string): Promise<Source> {
  return fetchJson(`${API_BASE}/sources/${id}`);
}

export async function getStats(): Promise<Stats> {
  return fetchJson(`${API_BASE}/sources/stats/summary`);
}

// ============= 管理 API =============

export interface SchedulerJob {
  id: string;
  name: string;
  next_run: string | null;
  trigger: string;
}

export interface SchedulerStatus {
  status: string;
  running: boolean;
  started_at?: string;
  jobs: SchedulerJob[];
  error?: string;
}

export async function getSchedulerStatus(): Promise<SchedulerStatus> {
  return fetchJson(`${API_BASE}/admin/scheduler-status`);
}

export async function triggerCollection(
  source: 'all' | 'tle' | 'gemini' | 'api' = 'all'
): Promise<{ status: string; message: string; timestamp?: string }> {
  return fetchJson(`${API_BASE}/admin/trigger-collection?source=${source}`, {
    method: 'POST',
  });
}
