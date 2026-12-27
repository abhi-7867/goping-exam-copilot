import type { PortalStatus } from '@/types';
import { cn } from '@/lib/utils';

interface StatusStyle {
  label: string;
  classes: string;
  dotClass: string;
  pingClass?: string;
}

const STATUS_STYLES: Record<PortalStatus, StatusStyle> = {
  UP: {
    label: 'Operational',
    classes:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shadow-[0_0_16px_-6px_rgba(16,185,129,0.5)]',
    dotClass: 'bg-emerald-500',
    pingClass: 'bg-emerald-400',
  },
  DEGRADED: {
    label: 'Degraded',
    classes:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 shadow-[0_0_16px_-6px_rgba(245,158,11,0.5)]',
    dotClass: 'bg-amber-500',
    pingClass: 'bg-amber-400',
  },
  DOWN: {
    label: 'Outage',
    classes:
      'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 shadow-[0_0_16px_-6px_rgba(244,63,94,0.55)]',
    dotClass: 'bg-rose-500',
    pingClass: 'bg-rose-400',
  },
  RECOVERED: {
    label: 'Recovered',
    classes:
      'border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 shadow-[0_0_16px_-6px_rgba(6,182,212,0.5)]',
    dotClass: 'bg-cyan-500',
  },
};

export interface StatusBadgeProps {
  status: PortalStatus;
  compact?: boolean;
  className?: string;
}

export function StatusBadge({ status, compact = false, className }: StatusBadgeProps) {
  const style = STATUS_STYLES[status];

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-mono font-semibold uppercase tracking-wide',
        compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]',
        style.classes,
        className,
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {style.pingClass ? (
          <span
            className={cn(
              'absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping',
              style.pingClass,
            )}
          />
        ) : null}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', style.dotClass)} />
      </span>
      <span>{compact ? status : style.label}</span>
    </span>
  );
}
