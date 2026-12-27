import type { Metadata } from 'next';
import { ExamsCatalog } from '@/components/exams/ExamsCatalog';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { getExams } from '@/lib/api/exams';
import { SITE_URL } from '@/lib/api/config';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Active Sarkari Exams, Eligibility & Deadlines',
  description:
    'Search SSC, RRB, UPPSC, IBPS, UPSC, and NTA exam notifications with parsed age limits, category relaxation tables, correction windows, and photo/signature upload rules.',
  alternates: {
    canonical: `${SITE_URL}/exams`,
  },
};

export default async function ExamsPage() {
  const exams = await getExams();
  const initialNowIso = new Date().toISOString();

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-500 dark:text-cyan-400">
          ISR Catalog • 5m Revalidation
        </span>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
          Active Sarkari Exams
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Parsed eligibility matrices, age relaxation caps, correction windows, and exact photo &amp;
          signature upload rules.
        </p>
      </div>

      <DisclaimerBanner defaultCollapsed />

      <ExamsCatalog exams={exams} initialNowIso={initialNowIso} />
    </div>
  );
}
