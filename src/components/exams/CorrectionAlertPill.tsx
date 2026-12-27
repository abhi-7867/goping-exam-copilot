import { cn } from '@/lib/utils';

interface CorrectionAlertPillProps {
  correctionOpen: boolean;
  className?: string;
}

export function CorrectionAlertPill({ correctionOpen, className }: CorrectionAlertPillProps) {
  if (!correctionOpen) return null;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-amber-700 shadow-glow-amber dark:text-amber-300',
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-80 motion-safe:animate-ping" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
      </span>
      <span>Correction Open</span>
    </span>
  );
}
