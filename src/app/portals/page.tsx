import type { Metadata } from 'next';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { PortalHealthDashboard } from '@/components/portals/PortalHealthDashboard';
import { getExams } from '@/lib/api/exams';
import { getPortalSnapshots } from '@/lib/api/portals';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Live Portal Health Monitor',
  description:
    'Real-time SSE telemetry for SSC, RRB, UPPSC, IBPS, UPSC, and NTA exam portals with latency sparklines and SSL expiry checks.',
};

interface PortalsPageProps {
  searchParams: Promise<{ highlight?: string }>;
}

export default async function PortalsPage({ searchParams }: PortalsPageProps) {
  const [{ highlight }, portals, exams] = await Promise.all([
    searchParams,
    getPortalSnapshots(),
    getExams(),
  ]);
  const initialNowIso = new Date().toISOString();

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-emerald-500">
          Live SSE Monitor
        </span>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
          Portal Health &amp; Event Log
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Redis-backed snapshots hydrated into a live Server-Sent Events stream with exponential
          backoff and polling fallback.
        </p>
      </div>

      <DisclaimerBanner defaultCollapsed />

      <PortalHealthDashboard
        initialPortals={portals}
        exams={exams}
        initialNowIso={initialNowIso}
        highlightPortalId={highlight}
        showEventLog
      />
    </div>
  );
}
