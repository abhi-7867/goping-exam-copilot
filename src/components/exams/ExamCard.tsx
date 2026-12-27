'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Users } from 'lucide-react';
import type { ExamSummary } from '@/types';
import { OrgEmblem } from '@/components/ui/OrgEmblem';
import { formatIndianDate, formatNumberIn } from '@/lib/utils';
import { CorrectionAlertPill } from './CorrectionAlertPill';
import { CountdownBadge } from './CountdownBadge';

interface ExamCardProps {
  exam: ExamSummary;
  initialNowIso: string;
  index?: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  CENTRAL: 'Central Govt',
  RAILWAY: 'Railways',
  STATE_PSC: 'State PSC',
  BANKING: 'Banking',
  ENTRANCE: 'NTA',
};

export function ExamCard({ exam, initialNowIso, index = 0 }: ExamCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="gp-card gp-card-interactive group flex flex-col p-5"
    >
      {/* Top Row: Category + Countdown / Correction Pulse */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {exam.category ? (
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
              {CATEGORY_LABELS[exam.category] ?? exam.category}
            </span>
          ) : null}
          <CorrectionAlertPill correctionOpen={exam.correctionOpen} />
        </div>
        <CountdownBadge deadlineAt={exam.deadlineAt} initialNowIso={initialNowIso} compact />
      </div>

      {/* Identity Row */}
      <div className="mt-4 flex items-start gap-3">
        <OrgEmblem idOrName={exam.portalId} />
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-500 dark:text-zinc-100 dark:group-hover:text-white">
            <Link href={`/exams/${exam.slug}`} className="focus-visible:outline-none">
              {exam.title}
            </Link>
          </h3>
          {exam.organization ? (
            <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {exam.organization}
            </p>
          ) : null}
        </div>
      </div>

      {/* Side-by-Side Stat Pills */}
      <dl className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="gp-recessed rounded-xl px-3 py-2.5">
          <dt className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Age Limit (UR)
          </dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
            {exam.eligibilityCfg.minAge}–{exam.eligibilityCfg.maxAge} yrs
          </dd>
        </div>
        <div className="gp-recessed rounded-xl px-3 py-2.5">
          <dt className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            <Users className="h-3 w-3 text-cyan-500" aria-hidden="true" />
            Vacancies
          </dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
            {typeof exam.vacancies === 'number' ? formatNumberIn(exam.vacancies) : 'TBA'}
          </dd>
        </div>
      </dl>

      {/* Bottom Action Bar */}
      <div className="mt-5 flex flex-1 items-end justify-between gap-3 border-t border-slate-200/80 pt-3.5 dark:border-white/[0.07]">
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Last Date
          </span>
          <time
            dateTime={exam.deadlineAt}
            className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-zinc-200"
          >
            {formatIndianDate(exam.deadlineAt)}
          </time>
        </div>

        <Link
          href={`/exams/${exam.slug}`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:border-white/15 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
        >
          <span>View Details</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </motion.article>
  );
}
