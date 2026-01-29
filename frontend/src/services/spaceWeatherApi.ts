/**
 * 空间天气 API 服务
 */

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

// ============= 类型定义 =============

export interface SolarWindData {
  speed: number;       // km/s
  density: number;     // particles/cm³
  temperature: number; // K
  timestamp: string;
}

export interface KpIndexData {
  kp_index: number;    // 0-9
  timestamp: string;
  alert_level: 'normal' | 'elevated' | 'storm';
}

export interface SpaceWeatherResponse {
  solar_wind: SolarWindData | null;
  kp_index: KpIndexData | null;
  cached: boolean;
}

// ============= API =============

export async function getSpaceWeather(): Promise<SpaceWeatherResponse> {
  return fetchJson(`${API_BASE}/space-weather`);
}

export async function getSolarWind(): Promise<SolarWindData> {
  return fetchJson(`${API_BASE}/space-weather/solar-wind`);
}

export async function getKpIndex(): Promise<KpIndexData> {
  return fetchJson(`${API_BASE}/space-weather/kp-index`);
}
