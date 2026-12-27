'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, AlertOctagon, Gauge, Globe, RefreshCw, Search } from 'lucide-react';
import type {
  ConnectionMode,
  ExamSummary,
  PortalHealthEvent,
  PortalStatus,
  PortalStatusSnapshot,
} from '@/types';
import { PORTAL_SSE_ENDPOINT, USE_MOCKS } from '@/lib/api/config';
import { fetchPortalSnapshotsClient } from '@/lib/api/portals';
import { startMockPortalStream } from '@/lib/mocks/mock-sse';
import { cn, formatIndianDate } from '@/lib/utils';
import { ConnectionBadge } from './ConnectionBadge';
import { PortalCard } from './PortalCard';

type FilterStatus = 'ALL' | PortalStatus;

const MAX_LATENCY_POINTS = 60;
const MAX_SSE_FAILURES_BEFORE_POLL = 3;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;
const POLLING_INTERVAL_MS = 15_000;
const SSE_RECOVERY_INTERVAL_MS = 60_000;
const MAX_EVENT_LOG_ITEMS = 12;

interface PortalHealthDashboardProps {
  initialPortals: PortalStatusSnapshot[];
  exams: ExamSummary[];
  initialNowIso: string;
  highlightPortalId?: string;
  showEventLog?: boolean;
}

const NAMED_SSE_EVENTS = [
  'portal-health',
  'portal-status',
  'PORTAL_STATUS_CHANGED',
  'PORTAL_HEARTBEAT',
  'PORTAL_RECOVERED',
  'PORTAL_OUTAGE_DETECTED',
  'PORTAL_SSL_EXPIRING',
] as const;

function parseHealthEvent(rawData: string): PortalHealthEvent | null {
  try {
    const parsed = JSON.parse(rawData) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Partial<PortalHealthEvent>;

    if (candidate.payload && typeof candidate.payload === 'object' && candidate.payload.portalId) {
      return {
        eventId: candidate.eventId ?? `evt-${Date.now()}`,
        eventType: candidate.eventType ?? 'PORTAL_HEARTBEAT',
        occurredAt: candidate.occurredAt ?? candidate.payload.lastCheckedAt ?? new Date().toISOString(),
        payload: candidate.payload,
      };
    }

    const bare = parsed as Partial<PortalStatusSnapshot>;
    if (bare.portalId && bare.status && typeof bare.latencyMs === 'number') {
      return {
        eventId: `evt-${Date.now()}`,
        eventType: 'PORTAL_HEARTBEAT',
        occurredAt: bare.lastCheckedAt ?? new Date().toISOString(),
        payload: bare as PortalStatusSnapshot,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function PortalHealthDashboard({
  initialPortals,
  exams,
  initialNowIso,
  highlightPortalId,
  showEventLog = false,
}: PortalHealthDashboardProps) {
  const [portals, setPortals] = useState<PortalStatusSnapshot[]>(initialPortals);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>(
    USE_MOCKS ? 'LIVE' : 'RECONNECTING',
  );
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [lastStreamUpdate, setLastStreamUpdate] = useState<string>(initialNowIso);
  const [nowMs, setNowMs] = useState<number>(() => new Date(initialNowIso).getTime());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('ALL');
  const [recentEvents, setRecentEvents] = useState<PortalHealthEvent[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [streamEpoch, setStreamEpoch] = useState(0);

  const initialPortalsRef = useRef<PortalStatusSnapshot[]>(initialPortals);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!highlightPortalId) return;
    const target = document.getElementById(`portal-${highlightPortalId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightPortalId]);

  const applyHealthEvent = useCallback((event: PortalHealthEvent) => {
    const incoming = event.payload;
    setLastStreamUpdate(event.occurredAt);
    setNowMs(Date.now());

    setPortals((prev) => {
      const idx = prev.findIndex((p) => p.portalId === incoming.portalId);
      if (idx === -1) {
        return [
          ...prev,
          {
            ...incoming,
            recentLatencies: (incoming.recentLatencies ?? [incoming.latencyMs]).slice(
              -MAX_LATENCY_POINTS,
            ),
          },
        ];
      }

      const existing = prev[idx];
      if (!existing) return prev;

      const nextLatencies =
        Array.isArray(incoming.recentLatencies) && incoming.recentLatencies.length >= 2
          ? incoming.recentLatencies.slice(-MAX_LATENCY_POINTS)
          : [...existing.recentLatencies, incoming.latencyMs].slice(-MAX_LATENCY_POINTS);

      const clone = [...prev];
      clone[idx] = { ...existing, ...incoming, recentLatencies: nextLatencies };
      return clone;
    });

    if (showEventLog) {
      setRecentEvents((prev) => [event, ...prev].slice(0, MAX_EVENT_LOG_ITEMS));
    }
  }, [showEventLog]);

  useEffect(() => {
    if (USE_MOCKS) {
      setConnectionMode('LIVE');
      setRetryAttempt(0);
      const stopMock = startMockPortalStream(
        initialPortalsRef.current,
        applyHealthEvent,
        3500,
      );
      return () => stopMock();
    }

    let disposed = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let pollingTimer: number | null = null;
    let sseRecoveryTimer: number | null = null;
    let failureCount = 0;

    const clearTimers = () => {
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pollingTimer !== null) window.clearInterval(pollingTimer);
      if (sseRecoveryTimer !== null) window.clearTimeout(sseRecoveryTimer);
      reconnectTimer = null;
      pollingTimer = null;
      sseRecoveryTimer = null;
    };

    const closeStream = () => {
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };

    const runPoll = async () => {
      if (disposed) return;
      try {
        const snapshots = await fetchPortalSnapshotsClient();
        if (disposed) return;
        setPortals(snapshots);
        setLastStreamUpdate(new Date().toISOString());
        setNowMs(Date.now());
      } catch {
        // Keep last valid snapshot visible during transient mobile drops.
      }
    };

    const startPollingFallback = () => {
      if (disposed) return;
      closeStream();
      setConnectionMode('POLLING');
      void runPoll();

      if (pollingTimer === null) {
        pollingTimer = window.setInterval(() => void runPoll(), POLLING_INTERVAL_MS);
      }

      sseRecoveryTimer = window.setTimeout(() => {
        if (disposed) return;
        clearTimers();
        failureCount = 0;
        connectSse();
      }, SSE_RECOVERY_INTERVAL_MS);
    };

    const connectSse = () => {
      if (disposed) return;
      closeStream();
      setConnectionMode('RECONNECTING');

      const source = new EventSource(PORTAL_SSE_ENDPOINT);
      eventSource = source;

      const handleMessage = (evt: MessageEvent<string>) => {
        const parsed = parseHealthEvent(evt.data);
        if (parsed) applyHealthEvent(parsed);
      };

      source.onopen = () => {
        if (disposed) return;
        failureCount = 0;
        setRetryAttempt(0);
        setConnectionMode('LIVE');
      };

      source.onmessage = handleMessage;
      for (const eventName of NAMED_SSE_EVENTS) {
        source.addEventListener(eventName, handleMessage as EventListener);
      }

      source.onerror = () => {
        if (disposed) return;
        closeStream();
        failureCount += 1;
        setRetryAttempt(failureCount);

        if (failureCount >= MAX_SSE_FAILURES_BEFORE_POLL) {
          startPollingFallback();
          return;
        }

        const rawDelay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (failureCount - 1));
        const jitter = rawDelay * (Math.random() * 0.4 - 0.2);
        const delayMs = Math.round(Math.max(500, rawDelay + jitter));

        setConnectionMode('RECONNECTING');
        reconnectTimer = window.setTimeout(() => connectSse(), delayMs);
      };
    };

    connectSse();

    return () => {
      disposed = true;
      clearTimers();
      closeStream();
    };
  }, [applyHealthEvent, streamEpoch]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchPortalSnapshotsClient();
      setPortals(fresh);
      setLastStreamUpdate(new Date().toISOString());
      setNowMs(Date.now());
    } catch {
      // Preserve visible snapshots on transient failure.
    } finally {
      setIsRefreshing(false);
    }
  };

  const examById = useMemo(() => {
    const map = new Map<string, ExamSummary>();
    exams.forEach((exam) => map.set(exam.id, exam));
    return map;
  }, [exams]);

  const summary = useMemo(() => {
    let up = 0;
    let degraded = 0;
    let down = 0;
    let recovered = 0;
    let latencySum = 0;
    let latencyCount = 0;
    let uptimeSum = 0;
    let uptimeCount = 0;

    for (const p of portals) {
      if (p.status === 'UP') up += 1;
      else if (p.status === 'DEGRADED') degraded += 1;
      else if (p.status === 'DOWN') down += 1;
      else if (p.status === 'RECOVERED') recovered += 1;

      if (p.status !== 'DOWN' && p.latencyMs > 0) {
        latencySum += p.latencyMs;
        latencyCount += 1;
      }
      if (typeof p.uptime24h === 'number') {
        uptimeSum += p.uptime24h;
        uptimeCount += 1;
      }
    }

    return {
      total: portals.length,
      up,
      degraded,
      down,
      recovered,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : 0,
      globalUptime: uptimeCount > 0 ? uptimeSum / uptimeCount : 100,
    };
  }, [portals]);

  const filteredPortals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return portals.filter((portal) => {
      if (statusFilter !== 'ALL' && portal.status !== statusFilter) return false;
      if (!q) return true;
      const examTitles = portal.linkedExamIds
        .map((id) => examById.get(id)?.title ?? id)
        .join(' ')
        .toLowerCase();
      return (
        portal.portalName.toLowerCase().includes(q) ||
        portal.portalId.toLowerCase().includes(q) ||
        (portal.category ?? '').toLowerCase().includes(q) ||
        examTitles.includes(q)
      );
    });
  }, [portals, statusFilter, searchQuery, examById]);

  const filterOptions: Array<{ value: FilterStatus; label: string; count: number }> = [
    { value: 'ALL', label: 'All', count: summary.total },
    { value: 'UP', label: 'UP', count: summary.up },
    { value: 'DEGRADED', label: 'Degraded', count: summary.degraded },
    { value: 'RECOVERED', label: 'Recovered', count: summary.recovered },
    { value: 'DOWN', label: 'Outage', count: summary.down },
  ];

  return (
    <section aria-label="Live portal health monitor" className="space-y-6">
      {/* Top 4-Card Bento Telemetry KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="gp-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Portals Monitored
            </span>
            <Globe className="h-4 w-4 text-indigo-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-100 sm:text-3xl">
            {summary.total}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {summary.up + summary.recovered} healthy right now
          </p>
        </div>

        <div className="gp-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              24h Global Uptime
            </span>
            <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-3xl">
            {summary.globalUptime.toFixed(1)}%
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            Rolling 60-probe window
          </p>
        </div>

        <div className="gp-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Avg Response Latency
            </span>
            <Gauge className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-100 sm:text-3xl">
            {summary.avgLatencyMs > 0 ? `${summary.avgLatencyMs}` : '—'}
            <span className="ml-1 text-sm font-medium text-zinc-500">ms</span>
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {summary.degraded > 0 ? `${summary.degraded} degraded (>1s)` : 'All under 1s SLA'}
          </p>
        </div>

        <div
          className={cn(
            'gp-card p-4',
            summary.down > 0 && 'border-rose-500/35 shadow-[inset_0_1px_0_rgba(244,63,94,0.2)]',
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Active Outages
            </span>
            <AlertOctagon
              className={cn('h-4 w-4', summary.down > 0 ? 'text-rose-500' : 'text-emerald-400')}
              aria-hidden="true"
            />
          </div>
          <p
            className={cn(
              'mt-2 font-mono text-2xl font-bold tabular-nums sm:text-3xl',
              summary.down > 0 ? 'text-rose-500' : 'text-emerald-500',
            )}
          >
            {summary.down}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {summary.down > 0 ? '5xx / timeout detected' : 'Zero active outages'}
          </p>
        </div>
      </div>

      {/* Stream Control + Filter Toolbar */}
      <div className="gp-card flex flex-col gap-3 p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <ConnectionBadge mode={connectionMode} retryAttempt={retryAttempt} />
            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Last event:{' '}
              <time dateTime={lastStreamUpdate} className="text-slate-900 dark:text-zinc-200">
                {formatIndianDate(lastStreamUpdate, true)}
              </time>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {connectionMode === 'POLLING' || connectionMode === 'DISCONNECTED' ? (
              <button
                type="button"
                onClick={() => {
                  setRetryAttempt(0);
                  setStreamEpoch((n) => n + 1);
                }}
                className="gp-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs"
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reconnect SSE</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={isRefreshing}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/20"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isRefreshing && 'motion-safe:animate-spin')}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-3 dark:border-white/[0.06] lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Filter portals by status" className="flex flex-wrap gap-1.5">
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(opt.value)}
                  className={cn(
                    'relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition',
                    active
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-white'
                      : 'border-slate-200 bg-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200',
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="portal-filter-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-indigo-400/40 bg-indigo-500/10"
                    />
                  ) : null}
                  <span className="relative z-10">{opt.label}</span>
                  <span className="relative z-10 rounded-full bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-700 dark:bg-white/[0.08] dark:text-zinc-300">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <label htmlFor="portal-search" className="sr-only">
              Search portals or exams
            </label>
            <input
              id="portal-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter SSC, RRB, UPPSC..."
              className="gp-recessed min-h-[38px] w-full rounded-lg pl-9 pr-3 text-xs text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
          </div>
        </div>
      </div>

      {/* Portal Grid */}
      {filteredPortals.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPortals.map((portal, index) => {
            const linkedExams = portal.linkedExamIds
              .map((id) => examById.get(id))
              .filter((e): e is ExamSummary => Boolean(e));

            return (
              <PortalCard
                key={portal.portalId}
                portal={portal}
                linkedExams={linkedExams}
                highlighted={highlightPortalId === portal.portalId}
                nowMs={nowMs}
                index={index}
              />
            );
          })}
        </div>
      ) : (
        <div className="gp-card p-10 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            No portals match your current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setSearchQuery('');
            }}
            className="mt-3 inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Optional Live SSE Event Log Tail */}
      {showEventLog ? (
        <div className="gp-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Live Telemetry Event Stream
            </h2>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
              {recentEvents.length} events
            </span>
          </div>

          {recentEvents.length === 0 ? (
            <p className="mt-3 font-mono text-xs text-zinc-500">
              Listening on <span className="text-cyan-400">/api/v1/stream/portals</span>...
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200 font-mono text-xs dark:divide-white/[0.06]">
              {recentEvents.map((evt) => (
                <li
                  key={evt.eventId}
                  className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-indigo-400/25 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-500 dark:text-indigo-300">
                      {evt.eventType}
                    </span>
                    <span className="font-sans text-xs font-semibold text-slate-900 dark:text-zinc-200">
                      {evt.payload.portalName.replace(/\s*\(.*?\)\s*/g, '')}
                    </span>
                    <span
                      className={cn(
                        'text-[11px]',
                        evt.payload.status === 'DOWN'
                          ? 'text-rose-400'
                          : evt.payload.status === 'DEGRADED'
                            ? 'text-amber-400'
                            : 'text-emerald-400',
                      )}
                    >
                      {evt.payload.status} • {evt.payload.latencyMs > 0 ? `${evt.payload.latencyMs}ms` : 'timeout'}
                    </span>
                  </div>
                  <time dateTime={evt.occurredAt} className="text-[11px] tabular-nums text-zinc-500">
                    {formatIndianDate(evt.occurredAt, true)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
