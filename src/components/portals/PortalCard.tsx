'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, Copy, ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ExamSummary, PortalStatusSnapshot } from '@/types';
import { useToast } from '@/components/providers/ToastProvider';
import { OrgEmblem } from '@/components/ui/OrgEmblem';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn, formatLatency, formatRelativeTime } from '@/lib/utils';
import { LatencySparkline } from './LatencySparkline';

interface PortalCardProps {
  portal: PortalStatusSnapshot;
  linkedExams: ExamSummary[];
  highlighted?: boolean;
  nowMs: number;
  index?: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  CENTRAL: 'Central Govt',
  RAILWAY: 'Railways',
  STATE_PSC: 'State PSC',
  BANKING: 'Banking',
  ENTRANCE: 'NTA',
};

export function PortalCard({
  portal,
  linkedExams,
  highlighted = false,
  nowMs,
  index = 0,
}: PortalCardProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const sslCritical = portal.sslDaysLeft <= 14;
  const sslWarning = portal.sslDaysLeft > 14 && portal.sslDaysLeft <= 30;
  const isSlow = portal.status === 'DEGRADED' || portal.latencyMs >= 1000;

  const handleCopyUrl = async () => {
    if (!portal.portalUrl) return;
    try {
      await navigator.clipboard.writeText(portal.portalUrl);
      setCopied(true);
      toast('Portal URL copied', {
        description: portal.portalUrl,
        tone: 'success',
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Clipboard unavailable', { tone: 'error' });
    }
  };

  return (
    <motion.article
      id={`portal-${portal.portalId}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn(
        'gp-card gp-card-interactive flex flex-col p-5',
        portal.status === 'DOWN' && 'border-rose-500/35 shadow-[inset_0_1px_0_rgba(244,63,94,0.18),0_8px_32px_-16px_rgba(244,63,94,0.3)]',
        portal.status === 'DEGRADED' && 'border-amber-500/30',
        highlighted && 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-[#09090B]',
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <OrgEmblem idOrName={portal.portalId} />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold leading-snug text-slate-900 dark:text-zinc-100">
              {portal.portalName.replace(/\s*\(.*?\)\s*/g, '')}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
              {portal.category ? (
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  {CATEGORY_LABELS[portal.category] ?? portal.category}
                </span>
              ) : null}
              {typeof portal.uptime24h === 'number' ? (
                <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {portal.uptime24h.toFixed(1)}% 24h
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <StatusBadge status={portal.status} compact />
      </div>

      {/* 3-Column Recessed Metric Bar */}
      <div className="gp-recessed mt-4 grid grid-cols-3 divide-x divide-slate-200 rounded-xl dark:divide-white/[0.06]">
        <div className="px-3 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Latency
          </span>
          <p
            className={cn(
              'mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm',
              portal.status === 'DOWN'
                ? 'text-rose-500'
                : isSlow
                  ? 'text-amber-500'
                  : 'text-slate-900 dark:text-zinc-100',
            )}
          >
            {formatLatency(portal.latencyMs, portal.status)}
          </p>
        </div>

        <div className="px-3 py-2.5">
          <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            {sslCritical || sslWarning ? (
              <ShieldAlert
                className={cn('h-3 w-3', sslCritical ? 'text-rose-500' : 'text-amber-500')}
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck className="h-3 w-3 text-emerald-500" aria-hidden="true" />
            )}
            SSL
          </span>
          <p
            className={cn(
              'mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm',
              sslCritical
                ? 'text-rose-500'
                : sslWarning
                  ? 'text-amber-500'
                  : 'text-slate-900 dark:text-zinc-100',
            )}
          >
            {portal.sslDaysLeft <= 0 ? 'Expired' : `${portal.sslDaysLeft}d left`}
          </p>
        </div>

        <div className="px-3 py-2.5">
          <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Checked
          </span>
          <p className="mt-0.5 truncate font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-zinc-200">
            {formatRelativeTime(portal.lastCheckedAt, nowMs)}
          </p>
        </div>
      </div>

      {/* Smooth Glowing Sparkline */}
      <LatencySparkline
        className="mt-3.5"
        data={portal.recentLatencies}
        status={portal.status}
        portalName={portal.portalName}
      />

      {portal.statusNote ? (
        <p className="mt-3 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {portal.statusNote}
        </p>
      ) : null}

      {/* Linked Active Exams Chips */}
      <div className="mt-3.5 flex-1">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Linked Exams ({portal.linkedExamIds.length})
        </p>
        {linkedExams.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {linkedExams.map((exam) => (
              <Link
                key={exam.id}
                href={`/exams/${exam.slug}`}
                className="inline-flex min-h-[26px] items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-800 transition hover:border-indigo-400/50 hover:bg-indigo-500/10 hover:text-indigo-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-indigo-400/50 dark:hover:text-indigo-200"
              >
                <span className="max-w-[190px] truncate">
                  {exam.title.replace(/ Recruitment.*| Posts.*/i, '')}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">No active exams linked.</p>
        )}
      </div>

      {/* Action Bar */}
      {portal.portalUrl ? (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-white/20 dark:hover:bg-white/[0.07]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy URL</span>
              </>
            )}
          </button>

          <a
            href={portal.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-500/10 dark:text-cyan-400"
          >
            <span>Open Site</span>
            <ExternalLink className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </div>
      ) : null}
    </motion.article>
  );
}
