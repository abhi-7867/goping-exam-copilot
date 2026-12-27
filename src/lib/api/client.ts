import type { ApiErrorBody, AuthTokenResponse } from '@/types';
import { authStore } from './auth-store';
import { getApiBaseUrl } from './config';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string | string[]>;
  public readonly traceId?: string;

  constructor(status: number, message: string, body?: ApiErrorBody) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.code ?? `HTTP_${status}`;
    this.details = body?.details;
    this.traceId = body?.traceId;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  headers?: HeadersInit;
  body?: unknown;
  /** Default: 12000 ms for mobile network resilience */
  timeoutMs?: number;
  /** Set true for public endpoints that should NOT send Authorization or trigger /login redirect */
  skipAuth?: boolean;
  /** Internal guard to prevent infinite 401 retry loops */
  _retried?: boolean;
  /** Next.js App Router fetch caching/revalidation hints (used in Server Components) */
  next?: NextFetchRequestConfig;
}

const REFRESH_ENDPOINT = '/api/v1/auth/refresh';
const DEFAULT_TIMEOUT_MS = 12_000;

/**
 * Single-flight refresh lock.
 * When multiple concurrent requests receive HTTP 401, only ONE refresh call is sent to the
 * gateway with the HttpOnly refresh cookie. Every waiting request awaits this same promise,
 * then retries once with the newly rotated in-memory access token.
 */
let refreshPromise: Promise<string | null> | null = null;
let redirectScheduled = false;

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}

function redirectToLogin(): void {
  if (typeof window === 'undefined' || redirectScheduled) return;

  const { pathname, search } = window.location;
  if (pathname.startsWith('/login')) return;

  redirectScheduled = true;
  const nextParam = encodeURIComponent(`${pathname}${search}`);
  window.location.assign(`/login?next=${nextParam}`);

  // Reset guard shortly after navigation attempt so SPA edge cases recover cleanly.
  window.setTimeout(() => {
    redirectScheduled = false;
  }, 2000);
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (typeof window === 'undefined') {
    return null;
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const response = await fetch(buildUrl(REFRESH_ENDPOINT), {
        method: 'POST',
        credentials: 'include', // Sends HttpOnly refresh cookie to Spring Cloud Gateway
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        authStore.clearSession();
        return null;
      }

      const data = (await response.json()) as Partial<AuthTokenResponse>;
      if (!data.accessToken || typeof data.accessToken !== 'string') {
        authStore.clearSession();
        return null;
      }

      authStore.setSession(data.accessToken, data.user ?? undefined, data.expiresInSeconds);
      return data.accessToken;
    } catch {
      authStore.clearSession();
      return null;
    } finally {
      window.clearTimeout(timer);
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Triggers a silent token refresh (e.g. on initial AuthProvider mount).
 * Returns true if a valid session was restored from the HttpOnly refresh cookie.
 */
export async function refreshAccessToken(): Promise<boolean> {
  const token = await performSingleFlightRefresh();
  return token !== null;
}

async function parseErrorBody(response: Response): Promise<ApiErrorBody | undefined> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return undefined;
  try {
    return (await response.json()) as ApiErrorBody;
  } catch {
    return undefined;
  }
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    headers: rawHeaders,
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    skipAuth = false,
    _retried = false,
    signal: externalSignal,
    ...restInit
  } = options;

  const headers = new Headers(rawHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (
      typeof body === 'string' ||
      body instanceof FormData ||
      body instanceof URLSearchParams ||
      body instanceof Blob ||
      body instanceof ArrayBuffer
    ) {
      serializedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(body);
    }
  }

  // Attach short-lived access token exclusively from in-memory store (browser only).
  if (!skipAuth && typeof window !== 'undefined') {
    const token = authStore.getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const controller = new AbortController();
  const timeoutId =
    timeoutMs > 0
      ? setTimeout(() => {
          controller.abort(new DOMException('Request timed out', 'TimeoutError'));
        }, timeoutMs)
      : undefined;

  const abortFromExternal = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      abortFromExternal();
    } else {
      externalSignal.addEventListener('abort', abortFromExternal, { once: true });
    }
  }

  try {
    const response = await fetch(buildUrl(path), {
      ...restInit,
      headers,
      body: serializedBody,
      // Include HttpOnly refresh cookies on browser requests.
      credentials: typeof window !== 'undefined' ? 'include' : restInit.credentials,
      signal: controller.signal,
    });

    // Handle 401 with single-flight refresh + single retry queue.
    if (response.status === 401 && !skipAuth && typeof window !== 'undefined') {
      const isRefreshCall = path.includes(REFRESH_ENDPOINT);

      if (!_retried && !isRefreshCall) {
        const refreshedToken = await performSingleFlightRefresh();
        if (refreshedToken) {
          return apiRequest<T>(path, {
            ...options,
            _retried: true,
          });
        }
      }

      authStore.clearSession();
      redirectToLogin();
      const errBody = await parseErrorBody(response);
      throw new ApiError(401, errBody?.message ?? 'Session expired. Please sign in again.', errBody);
    }

    if (!response.ok) {
      const errBody = await parseErrorBody(response);
      throw new ApiError(
        response.status,
        errBody?.message ?? `Request failed with status ${response.status}`,
        errBody,
      );
    }

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      return (await response.json()) as T;
    }

    return (await response.text()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
      throw new ApiError(408, 'Network timeout. Check your mobile data connection and retry.', {
        code: 'NETWORK_TIMEOUT',
      });
    }
    throw new ApiError(
      0,
      error instanceof Error ? error.message : 'Unable to reach GoPing gateway.',
      { code: 'NETWORK_ERROR' },
    );
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', abortFromExternal);
    }
  }
}

export const apiClient = {
  get<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'GET' });
  },
  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'POST', body });
  },
  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PUT', body });
  },
  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PATCH', body });
  },
  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'DELETE' });
  },
};
