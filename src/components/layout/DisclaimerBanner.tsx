'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical, ShieldAlert } from 'lucide-react';
import { USE_MOCKS } from '@/lib/api/config';

interface DisclaimerBannerProps {
  className?: string;
  defaultCollapsed?: boolean;
}

export function DisclaimerBanner({
  className = '',
  defaultCollapsed = false,
}: DisclaimerBannerProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <aside
      aria-label="Monitoring data disclaimer"
      className={`rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-2 text-xs text-amber-900 backdrop-blur-sm dark:text-amber-200/90 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="inline-flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          <span className="font-semibold text-amber-950 dark:text-amber-200">
            Unofficial Monitoring Snapshot
          </span>
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-500/80" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-amber-500/80" aria-hidden="true" />
          )}
        </button>

        {USE_MOCKS ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
            <FlaskConical className="h-3 w-3" aria-hidden="true" />
            Mock Mode
          </span>
        ) : null}
      </div>

      {!collapsed ? (
        <p className="mt-1.5 pl-5 text-[11px] leading-relaxed text-amber-900/85 dark:text-amber-100/70">
          Portal status, latency, and recovery estimates are independent monitoring snapshots—not
          official government SLAs. Always verify final deadlines on the official exam portal.
        </p>
      ) : null}
    </aside>
  );
}
