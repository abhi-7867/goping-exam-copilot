'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Info,
  Mail,
  Send,
  SlidersHorizontal,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {
  ExamSubscription,
  ExamSummary,
  NotificationChannel,
  ReservationCategory,
} from '@/types';
import { CountdownBadge } from '@/components/exams/CountdownBadge';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { OrgEmblem } from '@/components/ui/OrgEmblem';
import { fetchProfileRequest } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import {
  evaluateExamEligibility,
  getChannelDisplayLabel,
  getExamSubscriptions,
  toggleExamSubscription,
  type CandidateFilterInput,
} from '@/lib/api/eligibility';
import { HIGHEST_DEGREE_OPTIONS, INDIAN_STATES_AND_UTS } from '@/lib/mocks/part2-data';
import { cn, formatIndianDate } from '@/lib/utils';

type ResultTab = 'ALL' | 'ELIGIBLE' | 'MISMATCH' | 'SUBSCRIBED';

const CHANNELS: Array<{ value: NotificationChannel; Icon: typeof Bell }> = [
  { value: 'WEB_PUSH', Icon: BellRing },
  { value: 'EMAIL', Icon: Mail },
  { value: 'TELEGRAM', Icon: Send },
];

interface EligibilityMatcherClientProps {
  exams: ExamSummary[];
  initialNowIso: string;
}

export function EligibilityMatcherClient({
  exams,
  initialNowIso,
}: EligibilityMatcherClientProps) {
  const { isAuthenticated, isInitialized } = useAuth();
  const { toast } = useToast();

  const [candidate, setCandidate] = useState<CandidateFilterInput>({
    dob: '1999-06-15',
    category: 'OBC',
    highestDegree: 'GRADUATE_ANY',
    domicileState: 'Uttar Pradesh',
  });
  const [defaultChannels, setDefaultChannels] = useState<NotificationChannel[]>([
    'WEB_PUSH',
    'EMAIL',
  ]);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [subscriptions, setSubscriptions] = useState<ExamSubscription[]>([]);
  const [tab, setTab] = useState<ResultTab>('ALL');
  const [busyExamId, setBusyExamId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) {
      setProfileLoaded(false);
      return;
    }

    let active = true;
    void Promise.all([fetchProfileRequest(), getExamSubscriptions()])
      .then(([profile, subs]) => {
        if (!active) return;
        setCandidate({
          dob: profile.dob,
          category: profile.category,
          highestDegree: profile.highestDegree,
          domicileState: profile.domicileState,
        });
        if (profile.channels.length > 0) {
          setDefaultChannels(profile.channels);
        }
        setSubscriptions(subs);
        setProfileLoaded(true);
      })
      .catch(() => {
        // Keep quick-filter usable even if profile service is unavailable.
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, isInitialized]);

  const subByExamId = useMemo(() => {
    const map = new Map<string, ExamSubscription>();
    subscriptions.forEach((s) => map.set(s.examId, s));
    return map;
  }, [subscriptions]);

  const matches = useMemo(() => {
    return exams
      .map((exam) => evaluateExamEligibility(exam, candidate))
      .sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        return new Date(a.exam.deadlineAt).getTime() - new Date(b.exam.deadlineAt).getTime();
      });
  }, [exams, candidate]);

  const counts = useMemo(
    () => ({
      all: matches.length,
      eligible: matches.filter((m) => m.eligible).length,
      mismatch: matches.filter((m) => !m.eligible).length,
      subscribed: matches.filter((m) => subByExamId.has(m.exam.id)).length,
    }),
    [matches, subByExamId],
  );

  const visibleMatches = useMemo(() => {
    return matches.filter((m) => {
      if (tab === 'ELIGIBLE') return m.eligible;
      if (tab === 'MISMATCH') return !m.eligible;
      if (tab === 'SUBSCRIBED') return subByExamId.has(m.exam.id);
      return true;
    });
  }, [matches, tab, subByExamId]);

  const handleToggleExamAlert = async (examId: string, examTitle: string) => {
    if (!isAuthenticated) {
      setFeedbackError('Sign in to subscribe to exam deadline and portal recovery alerts.');
      toast('Sign in required for alerts', { tone: 'info' });
      return;
    }

    setFeedbackError(null);
    const previous = subscriptions;
    const existing = subByExamId.get(examId);
    const nextSubscribed = !existing;
    const nextChannels = existing ? [] : defaultChannels;

    setBusyExamId(examId);
    setSubscriptions((prev) => {
      const rest = prev.filter((s) => s.examId !== examId);
      if (!nextSubscribed) return rest;
      return [
        ...rest,
        { examId, channels: nextChannels, subscribedAt: new Date().toISOString() },
      ];
    });

    try {
      const confirmed = await toggleExamSubscription({
        examId,
        subscribed: nextSubscribed,
        channels: nextChannels,
      });
      setSubscriptions(confirmed);
      toast(
        nextSubscribed ? 'Subscribed to exam alerts' : 'Alerts turned off',
        { description: examTitle, tone: nextSubscribed ? 'success' : 'info' },
      );
    } catch (err) {
      setSubscriptions(previous);
      const msg =
        err instanceof ApiError
          ? `Alert update failed (reverted): ${err.message}`
          : 'Could not update alert subscription. Changes were reverted.';
      setFeedbackError(msg);
      toast('Subscription reverted', { description: msg, tone: 'error' });
    } finally {
      setBusyExamId(null);
    }
  };

  const handleToggleChannelForExam = async (
    examId: string,
    examTitle: string,
    channel: NotificationChannel,
  ) => {
    if (!isAuthenticated) {
      setFeedbackError('Sign in to customize per-exam notification channels.');
      toast('Sign in required', { tone: 'info' });
      return;
    }

    setFeedbackError(null);
    const previous = subscriptions;
    const existing = subByExamId.get(examId);
    const currentChannels = existing?.channels ?? [];
    const enabling = !currentChannels.includes(channel);
    const nextChannels = enabling
      ? [...currentChannels, channel]
      : currentChannels.filter((c) => c !== channel);

    setBusyExamId(examId);
    setSubscriptions((prev) => {
      const rest = prev.filter((s) => s.examId !== examId);
      if (nextChannels.length === 0) return rest;
      return [
        ...rest,
        { examId, channels: nextChannels, subscribedAt: new Date().toISOString() },
      ];
    });

    try {
      const confirmed = await toggleExamSubscription({
        examId,
        subscribed: nextChannels.length > 0,
        channels: nextChannels,
      });
      setSubscriptions(confirmed);
      toast(
        `${getChannelDisplayLabel(channel)} ${enabling ? 'enabled' : 'disabled'}`,
        { description: examTitle, tone: 'success' },
      );
    } catch (err) {
      setSubscriptions(previous);
      const msg =
        err instanceof ApiError
          ? `Channel update failed (reverted): ${err.message}`
          : 'Could not update notification channel. Changes were reverted.';
      setFeedbackError(msg);
      toast('Channel update failed', { tone: 'error' });
    } finally {
      setBusyExamId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Sync / Quick-Filter Bar */}
      <section aria-labelledby="matcher-filter-heading" className="gp-card p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <h2 id="matcher-filter-heading" className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {profileLoaded ? 'Synced with Saved Candidate Profile' : 'Quick Eligibility Parameters'}
            </h2>
          </div>

          {profileLoaded ? (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:underline dark:text-cyan-400"
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </Link>
          ) : (
            <Link
              href="/login?next=/eligibility"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:underline dark:text-cyan-400"
            >
              <span>Sign in to sync profile &amp; alerts →</span>
            </Link>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="match-dob" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Date of Birth
            </label>
            <input
              id="match-dob"
              type="date"
              value={candidate.dob}
              onChange={(e) => setCandidate((prev) => ({ ...prev, dob: e.target.value }))}
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 font-mono text-xs text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="match-category" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Category
            </label>
            <select
              id="match-category"
              value={candidate.category}
              onChange={(e) =>
                setCandidate((prev) => ({
                  ...prev,
                  category: e.target.value as ReservationCategory,
                }))
              }
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 text-sm text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            >
              <option value="GEN">GEN (Unreserved)</option>
              <option value="EWS">EWS</option>
              <option value="OBC">OBC (Non-Creamy)</option>
              <option value="SC">SC</option>
              <option value="ST">ST</option>
            </select>
          </div>

          <div>
            <label htmlFor="match-degree" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Qualification
            </label>
            <select
              id="match-degree"
              value={candidate.highestDegree}
              onChange={(e) =>
                setCandidate((prev) => ({ ...prev, highestDegree: e.target.value }))
              }
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 text-sm text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            >
              {HIGHEST_DEGREE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-domicile" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Domicile State
            </label>
            <select
              id="match-domicile"
              value={candidate.domicileState}
              onChange={(e) =>
                setCandidate((prev) => ({ ...prev, domicileState: e.target.value }))
              }
              className="gp-recessed mt-1.5 min-h-[42px] w-full rounded-xl px-3 text-sm text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            >
              {INDIAN_STATES_AND_UTS.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {feedbackError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackError}</span>
        </div>
      ) : null}

      {/* Match Tabs */}
      <div role="tablist" aria-label="Filter eligibility matches" className="flex flex-wrap gap-2">
        {(
          [
            { value: 'ALL', label: 'All Exams', count: counts.all },
            { value: 'ELIGIBLE', label: 'Likely Eligible', count: counts.eligible },
            { value: 'MISMATCH', label: 'Mismatch', count: counts.mismatch },
            { value: 'SUBSCRIBED', label: 'Subscribed', count: counts.subscribed },
          ] as Array<{ value: ResultTab; label: string; count: number }>
        ).map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.value)}
              className={cn(
                'relative inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition',
                active
                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-white'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200',
              )}
            >
              {active ? (
                <motion.span
                  layoutId="elig-tab-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full border border-indigo-400/40 bg-indigo-500/10"
                />
              ) : null}
              <span className="relative z-10">{item.label}</span>
              <span className="relative z-10 rounded-full bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] tabular-nums dark:bg-white/[0.08]">
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Horizontal Glass Cards */}
      <div className="space-y-4">
        {visibleMatches.map((match, idx) => {
          const sub = subByExamId.get(match.exam.id);
          const isSubscribed = Boolean(sub);
          const isBusy = busyExamId === match.exam.id;

          return (
            <motion.article
              key={match.exam.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.28,
                delay: Math.min(idx * 0.04, 0.24),
                ease: [0.22, 1, 0.36, 1],
              }}
              className={cn(
                'gp-card gp-card-interactive p-5 sm:p-6',
                match.eligible && 'border-emerald-500/25',
              )}
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                {/* Left Column: Status + Identity + Checkmark Chips */}
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide',
                        match.eligible
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 shadow-glow-emerald dark:text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-700 shadow-glow-rose dark:text-rose-300',
                      )}
                    >
                      {match.eligible ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{match.eligible ? 'Likely Eligible' : 'Not Eligible'}</span>
                    </span>
                    <CountdownBadge
                      deadlineAt={match.exam.deadlineAt}
                      initialNowIso={initialNowIso}
                      compact
                    />
                  </div>

                  <div className="flex items-start gap-3">
                    <OrgEmblem idOrName={match.exam.portalId} />
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold leading-snug text-slate-900 dark:text-zinc-50">
                        <Link
                          href={`/exams/${match.exam.slug}`}
                          className="transition hover:text-indigo-400"
                        >
                          {match.exam.title}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {match.exam.organization ?? match.exam.portalName} • Last date:{' '}
                        <span className="font-mono font-semibold text-slate-900 dark:text-zinc-200">
                          {formatIndianDate(match.exam.deadlineAt)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Match explanation chips */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {match.chips.map((chip) => (
                      <span
                        key={chip.label}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                          chip.status === 'MATCH' &&
                            'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300',
                          chip.status === 'MISMATCH' &&
                            'border-rose-500/30 bg-rose-500/[0.09] text-rose-700 dark:text-rose-300',
                          chip.status === 'INFO' &&
                            'border-amber-500/30 bg-amber-500/[0.09] text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {chip.status === 'MATCH' ? (
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : chip.status === 'MISMATCH' ? (
                          <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{chip.label}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Right Column: Alert Control Panel */}
                <div className="gp-recessed flex shrink-0 flex-col gap-2.5 rounded-2xl p-3.5 lg:w-[276px]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleExamAlert(match.exam.id, match.exam.title)}
                    className={cn(
                      'inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition disabled:opacity-60',
                      isSubscribed
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 shadow-glow-emerald hover:bg-emerald-500/20 dark:text-emerald-300'
                        : 'gp-btn-primary',
                    )}
                  >
                    {isSubscribed ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>{isBusy ? 'Updating...' : 'Subscribed ✓'}</span>
                      </>
                    ) : (
                      <>
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isBusy ? 'Saving...' : 'Subscribe to Alerts'}</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Alert channels">
                    {CHANNELS.map(({ value, Icon }) => {
                      const active = sub?.channels.includes(value) ?? false;
                      return (
                        <button
                          key={value}
                          type="button"
                          disabled={isBusy}
                          aria-pressed={active}
                          onClick={() =>
                            void handleToggleChannelForExam(match.exam.id, match.exam.title, value)
                          }
                          className={cn(
                            'inline-flex min-h-[34px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition disabled:opacity-60',
                            active
                              ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-700 shadow-[0_0_16px_-6px_rgba(99,102,241,0.65)] dark:text-indigo-200'
                              : 'border-slate-200 bg-white text-zinc-500 hover:border-slate-300 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200',
                          )}
                        >
                          <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{getChannelDisplayLabel(value)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}

        {visibleMatches.length === 0 ? (
          <div className="gp-card p-10 text-center text-sm text-zinc-500">
            No exams match this filter tab.
          </div>
        ) : null}
      </div>
    </div>
  );
}
