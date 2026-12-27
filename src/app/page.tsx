import Link from 'next/link';
import { ArrowRight, BookOpenCheck, FileCheck2 } from 'lucide-react';
import { ExamCard } from '@/components/exams/ExamCard';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { HeroRadarVisual } from '@/components/layout/HeroRadarVisual';
import { PortalHealthDashboard } from '@/components/portals/PortalHealthDashboard';
import { getExams } from '@/lib/api/exams';
import { getPortalSnapshots } from '@/lib/api/portals';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [portals, exams] = await Promise.all([getPortalSnapshots(), getExams()]);
  const initialNowIso = new Date().toISOString();

  const featuredExams = [...exams]
    .sort((a, b) => {
      if (a.correctionOpen !== b.correctionOpen) return a.correctionOpen ? -1 : 1;
      return new Date(a.deadlineAt).getTime() - new Date(b.deadlineAt).getTime();
    })
    .slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Refined Obsidian Hero Banner with Subtle 3D Glassmorphic Radar Accent */}
      <section className="gp-card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 left-1/3 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Real-Time Telemetry Active
            </span>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-4xl">
              Sarkari Portal Health &amp;{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">
                Exam Co-Pilot
              </span>
            </h1>

            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-base">
              Real-time latency probes, outage alerts, smart eligibility matching, and a
              pixel-accurate document studio for SSC, RRB, UPPSC, IBPS, UPSC, and NTA.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/tools/document-validator"
                className="gp-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-sm"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Open Photo Studio</span>
              </Link>
              <Link
                href="/exams"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-slate-400 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-100 dark:hover:border-white/25 dark:hover:bg-white/[0.08]"
              >
                <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                <span>Browse Active Exams</span>
              </Link>
            </div>
          </div>

          <HeroRadarVisual size="lg" className="hidden md:flex" />
        </div>
      </section>

      <DisclaimerBanner defaultCollapsed />

      <PortalHealthDashboard
        initialPortals={portals}
        exams={exams}
        initialNowIso={initialNowIso}
      />

      {/* Featured Upcoming Deadlines Strip */}
      <section aria-labelledby="featured-exams-heading" className="space-y-4 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="featured-exams-heading" className="text-xl font-bold text-slate-900 dark:text-zinc-100">
              Priority Deadlines &amp; Correction Windows
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
              Structured eligibility matrices and upload specs updated via ISR.
            </p>
          </div>
          <Link
            href="/exams"
            className="group inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400"
          >
            <span>View all {exams.length} exams</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featuredExams.map((exam, idx) => (
            <ExamCard key={exam.id} exam={exam} initialNowIso={initialNowIso} index={idx} />
          ))}
        </div>
      </section>
    </div>
  );
}
