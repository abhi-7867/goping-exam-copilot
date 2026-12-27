'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCircle2, Save, ShieldCheck, Sparkles } from 'lucide-react';
import type { NotificationChannel, ReservationCategory } from '@/types';
import { RequireRole } from '@/components/auth/RequireRole';
import { useAuth } from '@/components/providers/AuthProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import { fetchProfileRequest, updateProfileRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { HIGHEST_DEGREE_OPTIONS, INDIAN_STATES_AND_UTS } from '@/lib/mocks/part2-data';
import { cn } from '@/lib/utils';

const CATEGORIES: Array<{ value: ReservationCategory; label: string }> = [
  { value: 'GEN', label: 'GEN (Unreserved)' },
  { value: 'EWS', label: 'EWS' },
  { value: 'OBC', label: 'OBC (Non-Creamy)' },
  { value: 'SC', label: 'SC' },
  { value: 'ST', label: 'ST' },
];

const CHANNEL_OPTIONS: Array<{
  value: NotificationChannel;
  label: string;
  description: string;
}> = [
  {
    value: 'WEB_PUSH',
    label: 'Web Push',
    description: 'Instant browser alerts when a downed portal recovers.',
  },
  {
    value: 'EMAIL',
    label: 'Email',
    description: 'Daily deadline reminders and correction-window notices.',
  },
  {
    value: 'TELEGRAM',
    label: 'Telegram',
    description: 'Low-data mobile alerts via official GoPing bot.',
  },
];

function ProfileFormInner() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [category, setCategory] = useState<ReservationCategory>('GEN');
  const [highestDegree, setHighestDegree] = useState('GRADUATE_ANY');
  const [domicileState, setDomicileState] = useState('Uttar Pradesh');
  const [channels, setChannels] = useState<NotificationChannel[]>(['WEB_PUSH']);
  const [error, setError] = useState<string | null>(null);
  const [dobError, setDobError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchProfileRequest()
      .then((profile) => {
        if (!active) return;
        setFullName(profile.fullName);
        setDob(profile.dob);
        setCategory(profile.category);
        setHighestDegree(profile.highestDegree);
        setDomicileState(profile.domicileState);
        setChannels(profile.channels);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load profile details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleChannel = (channel: NotificationChannel) => {
    setChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel],
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setDobError(null);
    setSavedNotice(false);

    if (!dob) {
      setDobError('Date of birth is required to compute exam age eligibility accurately.');
      return;
    }
    const birthYear = Number(dob.split('-')[0]);
    const currentYear = new Date().getFullYear();
    if (Number.isNaN(birthYear) || birthYear < 1960 || birthYear > currentYear - 14) {
      setDobError('Please enter a valid candidate date of birth.');
      return;
    }

    setSaving(true);
    try {
      await updateProfileRequest({
        fullName: fullName.trim() || user?.name || 'Candidate',
        dob,
        category,
        highestDegree,
        domicileState,
        channels,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Candidate Profile &amp; Alert Preferences
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Powers automatic eligibility matching across SSC, RRB, UPPSC, IBPS, UPSC, and NTA.
          </p>
        </div>

        <Link
          href="/eligibility"
          className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3.5 text-xs font-semibold text-brand-900 hover:bg-brand-100"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Run Eligibility Matcher</span>
        </Link>
      </div>

      {/* Explicit security & privacy pledge */}
      <aside
        aria-label="Credential privacy notice"
        className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-950"
      >
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <p>
          <strong>Privacy Guarantee:</strong> GoPing only stores eligibility attributes (DOB,
          category, degree, domicile) and alert channels. We <strong>never</strong> request, accept,
          or store government portal login passwords, OTR credentials, or OTPs.
        </p>
      </aside>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-semibold text-slate-800">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-sm font-semibold text-slate-800">
              Account Email (Read-only)
            </label>
            <input
              id="prof-email"
              type="email"
              value={user?.email ?? ''}
              readOnly
              disabled
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 text-sm text-slate-600"
            />
          </div>

          <div>
            <label htmlFor="prof-dob" className="block text-sm font-semibold text-slate-800">
              Date of Birth
            </label>
            <input
              id="prof-dob"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              aria-invalid={Boolean(dobError)}
              aria-describedby={dobError ? 'prof-dob-err' : undefined}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            {dobError ? (
              <p id="prof-dob-err" role="alert" className="mt-1 text-xs font-medium text-red-700">
                {dobError}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="prof-category" className="block text-sm font-semibold text-slate-800">
              Reservation Category
            </label>
            <select
              id="prof-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReservationCategory)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prof-degree" className="block text-sm font-semibold text-slate-800">
              Highest Qualification
            </label>
            <select
              id="prof-degree"
              value={highestDegree}
              onChange={(e) => setHighestDegree(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {HIGHEST_DEGREE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prof-domicile" className="block text-sm font-semibold text-slate-800">
              Domicile State / UT
            </label>
            <select
              id="prof-domicile"
              value={domicileState}
              onChange={(e) => setDomicileState(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {INDIAN_STATES_AND_UTS.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notification Channel Preferences */}
        <fieldset className="border-t border-slate-200 pt-5">
          <legend className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bell className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Default Alert Notification Channels
          </legend>
          <p className="mt-1 text-xs text-slate-600">
            Used when subscribing to portal recovery, deadline, and correction-window alerts.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CHANNEL_OPTIONS.map((opt) => {
              const checked = channels.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className={cn(
                    'flex cursor-pointer flex-col rounded-xl border p-3.5 transition',
                    checked
                      ? 'border-brand-700 bg-brand-50/70 ring-1 ring-brand-600'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChannel(opt.value)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-800 focus:ring-brand-700"
                    />
                    <span className="text-sm font-bold text-slate-900">{opt.label}</span>
                  </span>
                  <span className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {opt.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900"
          >
            {error}
          </p>
        ) : null}

        {savedNotice ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Profile &amp; alert preferences saved successfully.</span>
          </p>
        ) : null}

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-800 px-5 text-sm font-semibold text-white transition hover:bg-brand-900 disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RequireRole allowedRoles={['USER', 'STUDENT', 'CYBER_CAFE_OP', 'ADMIN']} pageTitle="your profile">
      <ProfileFormInner />
    </RequireRole>
  );
}
