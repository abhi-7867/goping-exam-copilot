import type { AuthUser } from '@/types';

export interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  expiresAtMs: number | null;
  isInitialized: boolean;
}

type Listener = () => void;

/**
 * Strictly in-memory session store.
 * Access tokens are NEVER written to localStorage, sessionStorage, or JS-accessible cookies.
 * Long-lived rotation is handled exclusively via an HttpOnly SameSite refresh cookie
 * managed by the Spring Cloud Gateway / Auth Service.
 */
let state: AuthState = {
  accessToken: null,
  user: null,
  expiresAtMs: null,
  isInitialized: false,
};

const listeners = new Set<Listener>();

function emit(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

export const authStore = {
  getState(): AuthState {
    return state;
  },

  getAccessToken(): string | null {
    return state.accessToken;
  },

  setSession(accessToken: string, user?: AuthUser | null, expiresInSeconds?: number): void {
    state = {
      accessToken,
      user: user !== undefined ? user : state.user,
      expiresAtMs:
        typeof expiresInSeconds === 'number' && expiresInSeconds > 0
          ? Date.now() + expiresInSeconds * 1000
          : state.expiresAtMs,
      isInitialized: true,
    };
    emit();
  },

  setInitialized(): void {
    if (state.isInitialized) return;
    state = { ...state, isInitialized: true };
    emit();
  },

  clearSession(): void {
    state = {
      accessToken: null,
      user: null,
      expiresAtMs: null,
      isInitialized: true,
    };
    emit();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
