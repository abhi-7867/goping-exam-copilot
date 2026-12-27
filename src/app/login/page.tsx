'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, LockKeyhole, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { UserRole } from '@/types';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { loginRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { USE_MOCKS } from '@/lib/api/config';
import { sanitizeRedirectPath } from '@/lib/utils';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession, loginAsMockRole } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nextPath = sanitizeRedirectPath(searchParams.get('next'));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await loginRequest(email.trim(), password, rememberMe);
      if (!data.accessToken) {
        setError('Server did not return a valid session token.');
        return;
      }
      setSession(data.accessToken, data.user ?? null, data.expiresInSeconds);
      toast('Signed in successfully', {
        description: data.user?.email,
        tone: 'success',
      });
      router.push(nextPath);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in right now. Please try again.';
      setError(msg);
      toast('Sign in failed', { description: msg, tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickMockRole = (role: UserRole) => {
    loginAsMockRole(role);
    toast(`Mock session active: ${role}`, { tone: 'info' });
    const defaultTarget: Record<UserRole, string> = {
      USER: nextPath === '/' ? '/profile' : nextPath,
      STUDENT: nextPath === '/' ? '/eligibility' : nextPath,
      CYBER_CAFE_OP: nextPath === '/' ? '/operator/workspace' : nextPath,
      ADMIN: nextPath === '/' ? '/admin' : nextPath,
    };
    router.push(defaultTarget[role]);
  };

  return (
    <div className="gp-card mx-auto my-6 max-w-md p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/35 bg-gradient-to-br from-indigo-500/20 to-cyan-500/15 text-indigo-400">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            Sign in to GoPing
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Secure access to your Exam Co-Pilot workspace
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3 text-[11px] text-emerald-800 dark:text-emerald-200/90">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <p>
          Access tokens live <strong>strictly in memory</strong> with HttpOnly refresh cookies.
          Never stored in <code className="font-mono">localStorage</code>.
        </p>
      </div>

      <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-[11px] text-amber-800 dark:text-amber-200/90">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
        <p>
          <strong>Never</strong> enter your SSC, RRB, UPPSC, UPSC, or bank portal passwords or OTPs.
        </p>
      </div>

      {USE_MOCKS ? (
        <div className="mt-4 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.08] p-3.5">
          <p className="text-xs font-bold text-indigo-700 dark:text-indigo-200">
            Mock Mode — Quick Role Preview
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            Backend is in standalone mock mode (<code className="font-mono">NEXT_PUBLIC_USE_MOCKS=true</code>):
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickMockRole('STUDENT')}
              className="min-h-[34px] rounded-lg border border-indigo-400/30 bg-white/80 px-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:bg-white/[0.06] dark:text-indigo-200 dark:hover:bg-white/[0.12]"
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => handleQuickMockRole('CYBER_CAFE_OP')}
              className="min-h-[34px] rounded-lg border border-indigo-400/30 bg-white/80 px-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:bg-white/[0.06] dark:text-indigo-200 dark:hover:bg-white/[0.12]"
            >
              Cafe Op
            </button>
            <button
              type="button"
              onClick={() => handleQuickMockRole('ADMIN')}
              className="min-h-[34px] rounded-lg border border-indigo-400/30 bg-white/80 px-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:bg-white/[0.06] dark:text-indigo-200 dark:hover:bg-white/[0.12]"
            >
              Admin
            </button>
          </div>
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
          >
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-indigo-500 hover:underline dark:text-cyan-400"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="gp-recessed min-h-[44px] w-full rounded-xl pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 transition hover:text-slate-900 dark:hover:text-zinc-200"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 accent-indigo-500"
          />
          <span>Remember me for 30 days (HttpOnly persistent cookie)</span>
        </label>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="gp-btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
        New to GoPing?{' '}
        <Link href="/register" className="font-semibold text-indigo-500 hover:underline dark:text-cyan-400">
          Create a free account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="gp-card mx-auto my-8 h-96 max-w-md animate-pulse" />}>
      <LoginFormInner />
    </Suspense>
  );
}
