import { Radio, RefreshCw, Server, WifiOff } from 'lucide-react';
import type { ConnectionMode } from '@/types';
import { cn } from '@/lib/utils';

interface ConnectionBadgeProps {
  mode: ConnectionMode;
  retryAttempt?: number;
  className?: string;
}

export function ConnectionBadge({
  mode,
  retryAttempt = 0,
  className,
}: ConnectionBadgeProps) {
  if (mode === 'LIVE') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-emerald-700 shadow-glow-emerald dark:text-emerald-300',
          className,
        )}
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <Radio className="h-3 w-3" aria-hidden="true" />
        <span>Live Stream</span>
      </span>
    );
  }

  if (mode === 'RECONNECTING') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-amber-700 shadow-glow-amber dark:text-amber-300',
          className,
        )}
      >
        <RefreshCw className="h-3 w-3 motion-safe:animate-spin" aria-hidden="true" />
        <span>Reconnecting{retryAttempt > 0 ? ` (${retryAttempt})` : ''}</span>
      </span>
    );
  }

  if (mode === 'POLLING') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-cyan-700 shadow-glow-cyan dark:text-cyan-300',
          className,
        )}
      >
        <Server className="h-3 w-3" aria-hidden="true" />
        <span>Polling Fallback</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300 bg-slate-100 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-zinc-300',
        className,
      )}
    >
      <WifiOff className="h-3 w-3" aria-hidden="true" />
      <span>Offline</span>
    </span>
  );
}
