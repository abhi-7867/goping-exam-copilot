import { cn } from '@/lib/utils';

export function GoPingLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-8 w-8', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gp-brand-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#gp-brand-grad)" fillOpacity="0.14" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9.25" stroke="url(#gp-brand-grad)" strokeOpacity="0.55" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="9.5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.25" strokeDasharray="3 2.5" />
      <path
        d="M8.5 19H13.5L16.2 12.5L19.8 23.5L22.5 17.5H27.5"
        stroke="url(#gp-brand-grad)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27.5" cy="17.5" r="2.2" fill="#10B981" />
    </svg>
  );
}

interface OrgEmblemProps {
  idOrName: string;
  className?: string;
}

/**
 * Crisp minimal vector-style monochrome/duotone emblems for Indian exam bodies:
 * SSC, UPSC, IBPS, RRB, NTA, UPPSC.
 */
export function OrgEmblem({ idOrName, className }: OrgEmblemProps) {
  const key = idOrName.toLowerCase();

  let code = 'GOV';
  let accentClass = 'from-indigo-500/20 to-cyan-500/15 text-indigo-300 border-indigo-400/25';
  let shape = (
    <path d="M12 4L4 8.5V10H20V8.5L12 4ZM6 11.5V17H8.5V11.5H6ZM10.75 11.5V17H13.25V11.5H10.75ZM15.5 11.5V17H18V11.5H15.5ZM4 18.5V20H20V18.5H4Z" fill="currentColor" />
  );

  if (key.includes('ssc')) {
    code = 'SSC';
    accentClass = 'from-indigo-500/20 to-violet-500/10 text-indigo-300 border-indigo-400/30';
    shape = (
      <path d="M12 3.5L19 7V12.5C19 16.5 16 19.7 12 20.8C8 19.7 5 16.5 5 12.5V7L12 3.5ZM12 6.8L8.2 8.7V12.4C8.2 14.9 9.8 17 12 17.8C14.2 17 15.8 14.9 15.8 12.4V8.7L12 6.8Z" fill="currentColor" />
    );
  } else if (key.includes('rrb') || key.includes('railway')) {
    code = 'RRB';
    accentClass = 'from-cyan-500/20 to-sky-500/10 text-cyan-300 border-cyan-400/30';
    shape = (
      <path d="M12 3.5C8 3.5 5 6.5 5 10.5C5 14.5 8 17.5 12 17.5C16 17.5 19 14.5 19 10.5C19 6.5 16 3.5 12 3.5ZM8.5 9.5H15.5V12.5H8.5V9.5ZM7 19.2H17L18.5 21H5.5L7 19.2Z" fill="currentColor" />
    );
  } else if (key.includes('uppsc') || key.includes('state')) {
    code = 'PSC';
    accentClass = 'from-rose-500/20 to-orange-500/10 text-rose-300 border-rose-400/30';
    shape = (
      <path d="M12 3L14.5 8L20 8.8L16 12.7L16.9 18.2L12 15.6L7.1 18.2L8 12.7L4 8.8L9.5 8L12 3Z" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
    );
  } else if (key.includes('ibps') || key.includes('bank')) {
    code = 'IBPS';
    accentClass = 'from-emerald-500/20 to-teal-500/10 text-emerald-300 border-emerald-400/30';
    shape = (
      <path d="M12 3.5L3.5 8V9.5H20.5V8L12 3.5ZM5.5 11V17H8V11H5.5ZM10.75 11V17H13.25V11H10.75ZM16 11V17H18.5V11H16ZM3.5 18.5V20.2H20.5V18.5H3.5Z" fill="currentColor" />
    );
  } else if (key.includes('upsc')) {
    code = 'UPSC';
    accentClass = 'from-sky-500/20 to-indigo-500/10 text-sky-300 border-sky-400/30';
    shape = (
      <g>
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        <path d="M12 4.5V9.8M12 14.2V19.5M4.5 12H9.8M14.2 12H19.5" stroke="currentColor" strokeWidth="1.4" />
      </g>
    );
  } else if (key.includes('nta')) {
    code = 'NTA';
    accentClass = 'from-amber-500/20 to-yellow-500/10 text-amber-300 border-amber-400/30';
    shape = (
      <path d="M12 4L3 9L12 14L21 9L12 4ZM6 12.2V16.8C6 18.3 8.7 19.8 12 19.8C15.3 19.8 18 18.3 18 16.8V12.2L12 15.6L6 12.2Z" fill="currentColor" />
    );
  }

  return (
    <div
      title={code}
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br',
        'dark:bg-opacity-100',
        accentClass,
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        {shape}
      </svg>
    </div>
  );
}
