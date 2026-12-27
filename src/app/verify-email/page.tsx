'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { verifyEmailRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing from the link.');
      return;
    }

    let active = true;
    void verifyEmailRequest(token)
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message);
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Verification link is invalid or expired.',
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="gp-card mx-auto my-10 max-w-md p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
        {status === 'loading' ? (
          <Loader2 className="h-7 w-7 text-indigo-400 motion-safe:animate-spin" />
        ) : status === 'success' ? (
          <CheckCircle2 className="h-7 w-7 text-emerald-400" />
        ) : (
          <AlertCircle className="h-7 w-7 text-rose-400" />
        )}
      </div>

      <h1 className="mt-4 flex items-center justify-center gap-2 text-xl font-extrabold text-slate-900 dark:text-zinc-50">
        <MailCheck className="h-5 w-5 text-cyan-400" aria-hidden="true" />
        <span>Email Verification</span>
      </h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{message}</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <Link
          href={status === 'success' ? '/login' : '/settings'}
          className="gp-btn-primary inline-flex min-h-[44px] w-full items-center justify-center rounded-xl text-sm"
        >
          {status === 'success' ? 'Continue to Sign In' : 'Go to Account Settings'}
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="gp-card mx-auto my-10 h-64 max-w-md animate-pulse" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
