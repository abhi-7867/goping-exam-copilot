import type { Metadata } from 'next';
import { EligibilityMatcherClient } from '@/components/eligibility/EligibilityMatcherClient';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { getExams } from '@/lib/api/exams';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Smart Eligibility Matcher & Alert Subscriptions',
  description:
    'Match SSC, RRB, UPPSC, IBPS, UPSC, and NTA exams against your DOB, category relaxation, qualification, and domicile—and subscribe to recovery alerts.',
};

export default async function EligibilityPage() {
  const exams = await getExams();
  const initialNowIso = new Date().toISOString();

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-500 dark:text-cyan-400">
          Rule Engine • Instant Matching
        </span>
        <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
          Smart Eligibility Matcher
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Dynamic age relaxation, degree, and domicile evaluation paired with multi-channel alert
          subscriptions.
        </p>
      </div>

      <DisclaimerBanner defaultCollapsed />

      <EligibilityMatcherClient exams={exams} initialNowIso={initialNowIso} />
    </div>
  );
}
