/**
 * 变轨模拟 API 服务
 */
import type {
  ManeuverRequest,
  ManeuverResponse,
  CollisionCheckRequest,
  CollisionCheckResponse,
  AvoidanceRequest,
  AvoidanceResponse,
} from '../types/maneuver';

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

/**
 * 模拟卫星变轨
 */
export async function simulateManeuver(
  request: ManeuverRequest
): Promise<ManeuverResponse> {
  return fetchJson(`${API_BASE}/simulation/maneuver`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

/**
 * 检测碰撞风险
 */
export async function checkCollisions(
  request: CollisionCheckRequest
): Promise<CollisionCheckResponse> {
  return fetchJson(`${API_BASE}/simulation/collision-check`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

/**
 * 生成避让机动方案
 */
export async function generateAvoidance(
  request: AvoidanceRequest
): Promise<AvoidanceResponse> {
  return fetchJson(`${API_BASE}/simulation/avoidance`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
}
