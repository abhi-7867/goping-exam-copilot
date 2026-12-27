'use client';

import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { RequireRole } from '@/components/auth/RequireRole';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { changePasswordRequest, resendVerificationRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

function SettingsInner() {
  const { user, logout } = useAuth();
  const { toast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [resending, setResending] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await resendVerificationRequest();
      toast(res.message, { tone: 'success' });
    } catch (err) {
      toast('Could not resend email', {
        description: err instanceof ApiError ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setResending(false);
    }
  };

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirm password do not match.');
      return;
    }

    setSavingPw(true);
    try {
      const res = await changePasswordRequest({ currentPassword, newPassword, confirmPassword });
      setPwSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password updated', { tone: 'success' });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to update password.';
      setPwError(msg);
      toast('Update failed', { description: msg, tone: 'error' });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
          Security &amp; Session
        </span>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
          Account Settings
        </h1>
      </div>

      {/* Account Summary & Email Verification Status */}
      <section className="gp-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-zinc-100">
              {user?.name ?? 'User'}
            </p>
            <p className="font-mono text-xs text-zinc-500">{user?.email}</p>
            {user?.mobileNumber ? (
              <p className="mt-0.5 font-mono text-xs text-zinc-400">{user.mobileNumber}</p>
            ) : null}
          </div>

          <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 font-mono text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-300">
            {user?.role}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2 text-xs">
            {user?.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-500 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Email Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-semibold text-amber-500 dark:text-amber-300">
                <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Email Not Verified
              </span>
            )}
          </div>

          {!user?.emailVerified ? (
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResend()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/10 px-3.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 disabled:opacity-60 dark:text-indigo-200"
            >
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>
          ) : null}
        </div>
      </section>

      {/* Change Password Card */}
      <form onSubmit={(e) => void handleChangePassword(e)} noValidate className="gp-card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
            Change Password
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="st-curr" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Current Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="st-curr"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="gp-recessed min-h-[42px] w-full rounded-xl pl-3 pr-9 text-sm text-slate-900 dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label="Toggle password visibility"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="st-new" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              New Password
            </label>
            <input
              id="st-new"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 text-sm text-slate-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="st-confirm" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Confirm New Password
            </label>
            <input
              id="st-confirm"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 text-sm text-slate-900 dark:text-zinc-100"
            />
          </div>
        </div>

        {pwError ? (
          <p role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400">
            {pwError}
          </p>
        ) : null}
        {pwSuccess ? (
          <p role="status" className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
            {pwSuccess}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold text-rose-500 hover:bg-rose-500/20 dark:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out &amp; revoke session</span>
          </button>

          <button
            type="submit"
            disabled={savingPw}
            className="gp-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-5 text-xs disabled:opacity-60"
          >
            {savingPw ? (
              <>
                <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <span>Update Password</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <RequireRole
      allowedRoles={['USER', 'STUDENT', 'CYBER_CAFE_OP', 'ADMIN']}
      pageTitle="Account Settings"
    >
      <SettingsInner />
    </RequireRole>
  );
}
