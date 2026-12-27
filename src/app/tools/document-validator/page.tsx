import type { Metadata } from 'next';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { DocumentValidatorClient } from '@/components/validator/DocumentValidatorClient';
import { getExams } from '@/lib/api/exams';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Smart Document Validator Studio',
  description:
    'Split-pane photo, signature, and PDF validator studio with aspect-ratio-locked cropper, DPI headers, and binary-search KB compression.',
};

interface ValidatorPageProps {
  searchParams: Promise<{ exam?: string }>;
}

export default async function DocumentValidatorPage({ searchParams }: ValidatorPageProps) {
  const [{ exam: examSlug }, exams] = await Promise.all([searchParams, getExams()]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-cyan-400">
            Studio Workspace
          </span>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            Document Validator &amp; Auto-Fixer
          </h1>
        </div>
        <DisclaimerBanner defaultCollapsed className="sm:max-w-md" />
      </div>

      <DocumentValidatorClient exams={exams} initialExamSlug={examSlug} />
    </div>
  );
}
