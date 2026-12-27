import type {
  AuthTokenResponse,
  ChangePasswordRequest,
  ProfileUpdateRequest,
  RegisterRequest,
  ResetPasswordRequest,
  StudentProfile,
  UserRole,
} from '@/types';
import { DEFAULT_MOCK_PROFILE } from '@/lib/mocks/part2-data';
import { apiClient } from './client';
import { USE_MOCKS } from './config';

// Session-scoped mock profile (used ONLY when NEXT_PUBLIC_USE_MOCKS=true).
let mockProfileMemory: StudentProfile = { ...DEFAULT_MOCK_PROFILE, emailVerified: true };

export async function loginRequest(
  email: string,
  password: string,
  rememberMe = false,
): Promise<AuthTokenResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 350));
    const lower = email.toLowerCase();
    const role: UserRole = lower.includes('admin')
      ? 'ADMIN'
      : lower.includes('cafe') || lower.includes('op')
        ? 'CYBER_CAFE_OP'
        : 'STUDENT';

    const name = email.split('@')[0]?.replace(/[._-]/g, ' ') || 'Demo User';
    mockProfileMemory = {
      ...mockProfileMemory,
      email,
      fullName: mockProfileMemory.email === email ? mockProfileMemory.fullName : name,
      role,
    };

    return {
      accessToken: `mock.mem.${role}.${Date.now()}`,
      expiresInSeconds: rememberMe ? 3600 : 900,
      user: {
        id: `mock-${role.toLowerCase()}-1`,
        email,
        name: mockProfileMemory.fullName,
        mobileNumber: mockProfileMemory.mobileNumber ?? null,
        role,
        emailVerified: Boolean(mockProfileMemory.emailVerified),
      },
    };
  }

  return apiClient.post<AuthTokenResponse>(
    '/api/v1/auth/login',
    { email, password, rememberMe },
    { skipAuth: true },
  );
}

export async function registerRequest(payload: RegisterRequest): Promise<AuthTokenResponse> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 450));
    mockProfileMemory = {
      ...DEFAULT_MOCK_PROFILE,
      userId: `mock-${payload.role.toLowerCase()}-${Date.now()}`,
      fullName: payload.name,
      email: payload.email,
      mobileNumber: payload.mobileNumber ?? null,
      role: payload.role,
      emailVerified: false,
    };
    return {
      accessToken: `mock.mem.${payload.role}.${Date.now()}`,
      expiresInSeconds: 900,
      user: {
        id: mockProfileMemory.userId,
        email: payload.email,
        name: payload.name,
        mobileNumber: payload.mobileNumber ?? null,
        role: payload.role,
        emailVerified: false,
      },
    };
  }

  return apiClient.post<AuthTokenResponse>('/api/v1/auth/register', payload, { skipAuth: true });
}

export async function verifyEmailRequest(token: string): Promise<{ message: string }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 350));
    if (!token || token.length < 6) {
      throw new Error('Invalid or expired verification link.');
    }
    mockProfileMemory = { ...mockProfileMemory, emailVerified: true };
    return { message: 'Email verified successfully (mock mode).' };
  }

  return apiClient.post<{ message: string }>(
    '/api/v1/auth/verify-email',
    { token },
    { skipAuth: true },
  );
}

export async function resendVerificationRequest(): Promise<{ message: string }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 300));
    return { message: 'Verification link sent to your email (mock mode).' };
  }

  return apiClient.post<{ message: string }>('/api/v1/auth/verify-email/resend');
}

export async function forgotPasswordRequest(email: string): Promise<{ message: string }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 350));
    return { message: 'If that email is registered, a password reset link has been sent.' };
  }

  return apiClient.post<{ message: string }>(
    '/api/v1/auth/forgot-password',
    { email },
    { skipAuth: true },
  );
}

export async function resetPasswordRequest(
  payload: ResetPasswordRequest,
): Promise<{ message: string }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 400));
    if (!payload.token || payload.token.length < 6) {
      throw new Error('This password reset link is invalid or has expired.');
    }
    return { message: 'Password reset successfully. Please sign in with your new password.' };
  }

  return apiClient.post<{ message: string }>(
    '/api/v1/auth/reset-password',
    payload,
    { skipAuth: true },
  );
}

export async function changePasswordRequest(
  payload: ChangePasswordRequest,
): Promise<{ message: string }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 400));
    return { message: 'Password updated successfully (mock mode).' };
  }

  return apiClient.put<{ message: string }>('/api/v1/profile/password', payload);
}

export async function fetchProfileRequest(): Promise<StudentProfile> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return { ...mockProfileMemory, channels: [...mockProfileMemory.channels] };
  }

  return apiClient.get<StudentProfile>('/api/v1/profile');
}

export async function updateProfileRequest(payload: ProfileUpdateRequest): Promise<StudentProfile> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 380));
    mockProfileMemory = {
      ...mockProfileMemory,
      ...payload,
      channels: [...payload.channels],
      updatedAt: new Date().toISOString(),
    };
    return { ...mockProfileMemory, channels: [...mockProfileMemory.channels] };
  }

  return apiClient.put<StudentProfile>('/api/v1/profile', payload);
}

export function createMockRoleSession(role: UserRole): AuthTokenResponse {
  const emailByRole: Record<UserRole, string> = {
    USER: 'user@goping.in',
    STUDENT: 'aarav.verma@goping.in',
    CYBER_CAFE_OP: 'sharma.cybercafe@goping.in',
    ADMIN: 'ops.admin@goping.in',
  };
  const nameByRole: Record<UserRole, string> = {
    USER: 'Demo User',
    STUDENT: 'Aarav Verma',
    CYBER_CAFE_OP: 'Sharma Cyber Cafe',
    ADMIN: 'GoPing Ops Admin',
  };

  mockProfileMemory = {
    ...DEFAULT_MOCK_PROFILE,
    userId: `mock-${role.toLowerCase()}-1`,
    fullName: nameByRole[role],
    email: emailByRole[role],
    role,
    emailVerified: true,
  };

  return {
    accessToken: `mock.mem.${role}.${Date.now()}`,
    expiresInSeconds: 900,
    user: {
      id: mockProfileMemory.userId,
      email: mockProfileMemory.email,
      name: mockProfileMemory.fullName,
      mobileNumber: mockProfileMemory.mobileNumber ?? null,
      role,
      emailVerified: true,
    },
  };
}
