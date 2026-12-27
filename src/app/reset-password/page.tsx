'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/providers/ToastProvider';
import { resetPasswordRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { toast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Reset token is missing from the link. Please request a new reset email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPasswordRequest({ token, newPassword, confirmPassword });
      setSuccess(res.message);
      toast('Password reset successfully', { tone: 'success' });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to reset password. Link may be expired or already used.';
      setError(msg);
      toast('Reset failed', { description: msg, tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gp-card mx-auto my-8 max-w-md p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/35 bg-gradient-to-br from-indigo-500/20 to-cyan-500/15 text-cyan-400">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            Set New Password
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Single-use token invalidates all previous sessions
          </p>
        </div>
      </div>

      {success ? (
        <div className="mt-6 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{success}</p>
          </div>
          <Link
            href="/login"
            className="gp-btn-primary inline-flex min-h-[44px] w-full items-center justify-center rounded-xl text-sm"
          >
            Go to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="rp-new"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              New Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="rp-new"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="gp-recessed min-h-[44px] w-full rounded-xl pl-3.5 pr-11 text-sm text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:text-zinc-200"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="rp-confirm"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Confirm New Password
            </label>
            <input
              id="rp-confirm"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="gp-btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Reset Password</span>
            )}
          </button>

          <p className="text-center text-xs text-zinc-500">
            <Link href="/forgot-password" className="text-indigo-500 hover:underline dark:text-cyan-400">
              Request a new link
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="gp-card mx-auto my-8 h-80 max-w-md animate-pulse" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
