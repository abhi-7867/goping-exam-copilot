import type { PortalStatusSnapshot } from '@/types';
import { getMockPortals } from '@/lib/mocks/data';
import { apiClient } from './client';
import { USE_MOCKS } from './config';

/**
 * Fetches initial Redis-backed portal snapshots from the Spring Cloud Gateway.
 * In mock mode (NEXT_PUBLIC_USE_MOCKS=true), returns deterministic sample data
 * for zero-layout-shift SSR rendering.
 */
export async function getPortalSnapshots(): Promise<PortalStatusSnapshot[]> {
  if (USE_MOCKS) {
    return getMockPortals();
  }

  return apiClient.get<PortalStatusSnapshot[]>('/api/v1/portals/status', {
    skipAuth: true,
    cache: 'no-store',
    timeoutMs: 8_000,
  });
}

/**
 * Client-side polling fallback helper used when SSE fails repeatedly.
 */
export async function fetchPortalSnapshotsClient(
  signal?: AbortSignal,
): Promise<PortalStatusSnapshot[]> {
  if (USE_MOCKS) {
    return getMockPortals();
  }

  return apiClient.get<PortalStatusSnapshot[]>('/api/v1/portals/status', {
    skipAuth: true,
    cache: 'no-store',
    signal,
    timeoutMs: 8_000,
  });
}
