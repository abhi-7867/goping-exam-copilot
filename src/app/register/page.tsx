'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { registerRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';

type SelfRegisterRole = 'STUDENT' | 'CYBER_CAFE_OP';

interface FieldErrors {
  name?: string;
  email?: string;
  mobileNumber?: string;
  password?: string;
  confirmPassword?: string;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: Math.max(1, score), label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Strong', color: 'bg-cyan-400' };
  return { score, label: 'Very strong', color: 'bg-emerald-500' };
}

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [role, setRole] = useState<SelfRegisterRole>('STUDENT');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = password ? getPasswordStrength(password) : null;

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    if (name.trim().length < 2) {
      errors.name = 'Enter your full name (minimum 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (mobileNumber.trim() && !/^[+]?[0-9\s-]{10,15}$/.test(mobileNumber.trim())) {
      errors.mobileNumber = 'Enter a valid 10-digit mobile number.';
    }
    if (password.length < 8) {
      errors.password = 'Use at least 8 characters for your password.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const data = await registerRequest({
        name: name.trim(),
        email: email.trim(),
        mobileNumber: mobileNumber.trim() || undefined,
        password,
        confirmPassword,
        role,
      });
      setSession(data.accessToken, data.user ?? null, data.expiresInSeconds);
      toast('Account created', {
        description: 'Check your email inbox to verify your address.',
        tone: 'success',
      });
      router.push(role === 'CYBER_CAFE_OP' ? '/operator/workspace' : '/profile');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not complete registration. Please try again.';
      setFormError(msg);
      toast('Signup failed', { description: msg, tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gp-card mx-auto my-6 max-w-lg p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/35 bg-gradient-to-br from-indigo-500/20 to-cyan-500/15 text-indigo-400">
          <UserPlus className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            Create GoPing Account
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Smart eligibility matching, alerts &amp; document studio
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-[11px] text-amber-800 dark:text-amber-200/90">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
        <p>
          <strong>Zero Government Credentials:</strong> Never enter SSC, RRB, UPPSC, UPSC, or bank
          portal passwords or OTPs here.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
        <fieldset>
          <legend className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Account Type
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={role === 'STUDENT'}
              onClick={() => setRole('STUDENT')}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border p-3 text-left transition',
                role === 'STUDENT'
                  ? 'border-indigo-500/60 bg-indigo-500/15 shadow-glow-indigo'
                  : 'border-slate-200 bg-transparent hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20',
              )}
            >
              <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" aria-hidden="true" />
              <span>
                <span className="block text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Student
                </span>
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Eligibility match &amp; alerts
                </span>
              </span>
            </button>

            <button
              type="button"
              aria-pressed={role === 'CYBER_CAFE_OP'}
              onClick={() => setRole('CYBER_CAFE_OP')}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border p-3 text-left transition',
                role === 'CYBER_CAFE_OP'
                  ? 'border-indigo-500/60 bg-indigo-500/15 shadow-glow-indigo'
                  : 'border-slate-200 bg-transparent hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20',
              )}
            >
              <Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
              <span>
                <span className="block text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Cyber-Cafe Operator
                </span>
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Batch candidate doc queue
                </span>
              </span>
            </button>
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="reg-name"
            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
          >
            Full Name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            placeholder="e.g. Aarav Verma"
            className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
          />
          {fieldErrors.name ? (
            <p role="alert" className="mt-1 text-xs font-medium text-rose-400">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-email"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              placeholder="you@example.com"
              className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
            {fieldErrors.email ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-400">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-mobile"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Mobile Number
            </label>
            <input
              id="reg-mobile"
              type="tel"
              autoComplete="tel"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              aria-invalid={Boolean(fieldErrors.mobileNumber)}
              placeholder="+91 98765 43210"
              className="gp-recessed mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
            {fieldErrors.mobileNumber ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-400">
                {fieldErrors.mobileNumber}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-password"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                placeholder="Min 8 characters"
                className="gp-recessed min-h-[44px] w-full rounded-xl pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:text-zinc-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {strength ? (
              <div className="mt-2 flex items-center gap-2">
                <div className="grid flex-1 grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={cn(
                        'h-1 rounded-full',
                        step <= strength.score ? strength.color : 'bg-white/10',
                      )}
                    />
                  ))}
                </div>
                <span className="font-mono text-[10px] text-zinc-400">{strength.label}</span>
              </div>
            ) : null}
            {fieldErrors.password ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-400">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-confirm"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              Confirm Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                placeholder="Re-enter password"
                className="gp-recessed min-h-[44px] w-full rounded-xl pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:text-zinc-200"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-400">
                {fieldErrors.confirmPassword}
              </p>
            ) : null}
          </div>
        </div>

        {formError ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
          >
            {formError}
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
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-indigo-500 hover:underline dark:text-cyan-400">
          Sign in
        </Link>
      </p>
    </div>
  );
}
