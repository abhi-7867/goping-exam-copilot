'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { AuthTokenResponse, AuthUser, UserRole } from '@/types';
import { createMockRoleSession } from '@/lib/api/auth';
import { authStore, type AuthState } from '@/lib/api/auth-store';
import { apiClient, refreshAccessToken } from '@/lib/api/client';
import { USE_MOCKS } from '@/lib/api/config';

interface AuthContextValue extends AuthState {
  isAuthenticated: boolean;
  setSession: (accessToken: string, user?: AuthUser | null, expiresInSeconds?: number) => void;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  hasRole: (allowedRoles: UserRole[]) => boolean;
  loginAsMockRole: (role: UserRole) => AuthTokenResponse;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SERVER_SNAPSHOT: AuthState = {
  accessToken: null,
  user: null,
  expiresAtMs: null,
  isInitialized: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(
    authStore.subscribe,
    authStore.getState,
    () => SERVER_SNAPSHOT,
  );
  const attemptedMountRefreshRef = useRef(false);

  // Silent refresh on app mount using HttpOnly refresh cookie (POST /api/v1/auth/refresh).
  useEffect(() => {
    if (attemptedMountRefreshRef.current) return;
    attemptedMountRefreshRef.current = true;

    if (USE_MOCKS) {
      authStore.setInitialized();
      return;
    }

    void refreshAccessToken().finally(() => {
      authStore.setInitialized();
    });
  }, []);

  const setSession = useCallback(
    (accessToken: string, user?: AuthUser | null, expiresInSeconds?: number) => {
      authStore.setSession(accessToken, user, expiresInSeconds);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    if (USE_MOCKS) {
      authStore.setInitialized();
      return authStore.getAccessToken() !== null;
    }
    return refreshAccessToken();
  }, []);

  const logout = useCallback(async () => {
    try {
      if (!USE_MOCKS) {
        await apiClient.post<void>('/api/v1/auth/logout', undefined, { skipAuth: true });
      }
    } finally {
      authStore.clearSession();
    }
  }, []);

  const hasRole = useCallback(
    (allowedRoles: UserRole[]) => {
      if (!snapshot.user) return false;
      return allowedRoles.includes(snapshot.user.role);
    },
    [snapshot.user],
  );

  const loginAsMockRole = useCallback((role: UserRole): AuthTokenResponse => {
    const token = createMockRoleSession(role);
    authStore.setSession(token.accessToken, token.user ?? null, token.expiresInSeconds);
    return token;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...snapshot,
      isAuthenticated: snapshot.accessToken !== null,
      setSession,
      refreshSession,
      logout,
      hasRole,
      loginAsMockRole,
    }),
    [snapshot, setSession, refreshSession, logout, hasRole, loginAsMockRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
