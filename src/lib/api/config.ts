function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Public Spring Cloud Gateway base URL exposed to the browser (used by fetch & EventSource).
 */
export const API_BASE_URL = stripTrailingSlash(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8080',
);

/**
 * Returns the gateway base URL for server-side fetches (supports internal Docker/K8s override)
 * or client-side fetches.
 */
export function getApiBaseUrl(): string {
  if (typeof window === 'undefined' && process.env.API_INTERNAL_BASE_URL) {
    return stripTrailingSlash(process.env.API_INTERNAL_BASE_URL);
  }
  return API_BASE_URL;
}

/**
 * Toggle standalone mock mode when backend services are not yet running.
 */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true';

/**
 * Public canonical URL used in SEO metadata and OpenGraph tags.
 */
export const SITE_URL = stripTrailingSlash(
  process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
);

export const PORTAL_SSE_ENDPOINT = `${API_BASE_URL}/api/v1/stream/portals`;
