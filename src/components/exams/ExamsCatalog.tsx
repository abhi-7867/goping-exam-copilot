'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import type { ExamSummary, PortalCategory } from '@/types';
import { cn } from '@/lib/utils';
import { ExamCard } from './ExamCard';

interface ExamsCatalogProps {
  exams: ExamSummary[];
  initialNowIso: string;
}

type CategoryFilter = 'ALL' | PortalCategory;
type StatusFilter = 'ALL' | 'ACTIVE' | 'CORRECTION' | 'CLOSED';

const CATEGORY_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'CENTRAL', label: 'Central Govt' },
  { value: 'BANKING', label: 'Banking' },
  { value: 'RAILWAY', label: 'Railways' },
  { value: 'STATE_PSC', label: 'State PSC' },
  { value: 'ENTRANCE', label: 'NTA' },
];

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All Status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'CORRECTION', label: 'Correction Window' },
  { value: 'CLOSED', label: 'Closed' },
];

export function ExamsCatalog({ exams, initialNowIso }: ExamsCatalogProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const nowMs = useMemo(() => new Date(initialNowIso).getTime(), [initialNowIso]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((exam) => {
      if (category !== 'ALL' && exam.category !== category) return false;
      const isClosed = new Date(exam.deadlineAt).getTime() <= nowMs;
      if (statusFilter === 'ACTIVE' && isClosed) return false;
      if (statusFilter === 'CLOSED' && !isClosed) return false;
      if (statusFilter === 'CORRECTION' && !exam.correctionOpen) return false;
      if (!q) return true;
      return (
        exam.title.toLowerCase().includes(q) ||
        (exam.organization ?? '').toLowerCase().includes(q) ||
        (exam.advtNo ?? '').toLowerCase().includes(q) ||
        exam.eligibilityCfg.degrees.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [exams, query, category, statusFilter, nowMs]);

  return (
    <div className="space-y-6">
      {/* Sticky Glass Filter & Search Bar */}
      <div className="gp-card sticky top-20 z-20 space-y-3 p-4 backdrop-blur-xl dark:bg-[#111217]/88">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <label htmlFor="exam-search" className="sr-only">
              Search exams by name, board, or degree
            </label>
            <input
              id="exam-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SSC CGL, NTPC, Diploma, B.Tech..."
              className="gp-recessed min-h-[40px] w-full rounded-xl pl-9 pr-3 text-sm text-slate-900 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none dark:text-zinc-100"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by exam status"
            className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/70 p-1 dark:border-white/[0.08] dark:bg-[#0D0E12]"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(opt.value)}
                  className={cn(
                    'relative rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition',
                    active
                      ? 'text-slate-900 dark:text-white'
                      : 'text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200',
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="exam-status-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-white/[0.1]"
                    />
                  ) : null}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-white/[0.06]">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by exam category">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(opt.value)}
                  className={cn(
                    'min-h-[32px] rounded-full border px-3 text-xs font-semibold transition',
                    active
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <p className="font-mono text-[11px] text-zinc-500" aria-live="polite">
            <strong className="text-slate-900 dark:text-zinc-200">{filtered.length}</strong> / {exams.length} exams
          </p>
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((exam, idx) => (
            <ExamCard key={exam.id} exam={exam} initialNowIso={initialNowIso} index={idx} />
          ))}
        </div>
      ) : (
        <div className="gp-card p-10 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            No exams match your filter criteria.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('ALL');
              setStatusFilter('ALL');
            }}
            className="mt-3 inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
