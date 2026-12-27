import Link from 'next/link';
import { GoPingLogo } from '@/components/ui/OrgEmblem';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white/60 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#09090B]/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-7 text-xs text-slate-600 dark:text-zinc-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <GoPingLogo className="mt-0.5 h-7 w-7 shrink-0" />
          <div>
            <p className="font-semibold text-slate-900 dark:text-zinc-100">
              GoPing — Sarkari Portal Health Tracker &amp; Smart Exam Co-Pilot
            </p>
            <p className="mt-1 max-w-xl text-[11px] text-slate-500 dark:text-zinc-500">
              Independent student &amp; cyber-cafe telemetry utility. Not affiliated with SSC, RRB,
              UPSC, UPPSC, IBPS, or NTA. Never enter government portal passwords or OTPs here.
            </p>
          </div>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 font-medium">
          <Link href="/portals" className="transition hover:text-indigo-500 dark:hover:text-cyan-400">
            Portals
          </Link>
          <Link href="/exams" className="transition hover:text-indigo-500 dark:hover:text-cyan-400">
            Exams
          </Link>
          <Link href="/eligibility" className="transition hover:text-indigo-500 dark:hover:text-cyan-400">
            Eligibility
          </Link>
          <Link href="/tools/document-validator" className="transition hover:text-indigo-500 dark:hover:text-cyan-400">
            Validator
          </Link>
          <Link href="/profile" className="transition hover:text-indigo-500 dark:hover:text-cyan-400">
            Profile
          </Link>
        </nav>
      </div>
    </footer>
  );
}
