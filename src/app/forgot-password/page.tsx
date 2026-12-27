'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useToast } from '@/components/providers/ToastProvider';
import { forgotPasswordRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmittedMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPasswordRequest(email.trim());
      setSubmittedMessage(res.message);
      toast('Reset instructions sent', { tone: 'success' });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not send reset email right now. Please try again.';
      setError(msg);
      toast('Request failed', { description: msg, tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gp-card mx-auto my-8 max-w-md p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/35 bg-gradient-to-br from-indigo-500/20 to-cyan-500/15 text-indigo-400">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            Forgot Password
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Receive a single-use reset link valid for 15 minutes
          </p>
        </div>
      </div>

      {submittedMessage ? (
        <div className="mt-6 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{submittedMessage}</p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="fp-email"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Registered Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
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
            className="gp-btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                <span>Sending reset link...</span>
              </>
            ) : (
              <span>Send Reset Link</span>
            )}
          </button>

          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            Remembered your password?{' '}
            <Link href="/login" className="font-semibold text-indigo-500 hover:underline dark:text-cyan-400">
              Back to Sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
