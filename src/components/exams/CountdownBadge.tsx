'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, Clock } from 'lucide-react';
import { cn, getCountdownParts } from '@/lib/utils';

interface CountdownBadgeProps {
  deadlineAt: string;
  initialNowIso: string;
  compact?: boolean;
  className?: string;
}

export function CountdownBadge({
  deadlineAt,
  initialNowIso,
  compact = false,
  className,
}: CountdownBadgeProps) {
  const [nowMs, setNowMs] = useState<number>(() => new Date(initialNowIso).getTime());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const parts = getCountdownParts(deadlineAt, nowMs);
  const Icon = parts.isUrgent ? Clock : CalendarClock;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-mono font-semibold tabular-nums',
        compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]',
        parts.isClosed &&
          'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300',
        !parts.isClosed &&
          parts.isUrgent &&
          'border-amber-500/40 bg-amber-500/15 text-amber-700 shadow-glow-amber dark:text-amber-300',
        !parts.isClosed &&
          !parts.isUrgent &&
          'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 shadow-glow-emerald dark:text-emerald-300',
        className,
      )}
    >
      <Icon className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5', 'shrink-0')} aria-hidden="true" />
      <span>{parts.label}</span>
    </span>
  );
}
