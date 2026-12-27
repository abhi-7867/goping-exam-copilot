import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileCheck2,
  ListChecks,
  ReceiptIndianRupee,
  Users,
} from 'lucide-react';
import { CorrectionAlertPill } from '@/components/exams/CorrectionAlertPill';
import { CountdownBadge } from '@/components/exams/CountdownBadge';
import { DocumentSpecsGrid } from '@/components/exams/DocumentSpecsGrid';
import { EligibilityTable } from '@/components/exams/EligibilityTable';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { SITE_URL } from '@/lib/api/config';
import { getExamBySlug, getExamSlugsForStaticParams } from '@/lib/api/exams';
import { formatCurrencyInr, formatIndianDate, formatNumberIn } from '@/lib/utils';

// Incremental Static Regeneration every 5 minutes (300 seconds)
export const revalidate = 300;

interface ExamDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const slugs = await getExamSlugsForStaticParams();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: ExamDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);

  if (!exam) {
    return {
      title: 'Exam Not Found',
      description: 'The requested exam notification could not be found on GoPing.',
      robots: { index: false, follow: false },
    };
  }

  const deadlineFormatted = formatIndianDate(exam.deadlineAt);
  const description = `${exam.title}: Age limit ${exam.eligibilityCfg.minAge}–${exam.eligibilityCfg.maxAge} yrs (with category relaxation), last date ${deadlineFormatted}, required photo & signature KB specs, and live ${exam.portalName ?? exam.portalId} portal status.`;
  const canonicalUrl = `${SITE_URL}/exams/${exam.slug}`;

  return {
    title: `${exam.title} — Eligibility, Last Date & Photo Specs`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${exam.title} | GoPing`,
      description,
      url: canonicalUrl,
      type: 'article',
      modifiedTime: exam.lastUpdatedAt ?? undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${exam.title} — Eligibility & Upload Specs`,
      description,
    },
  };
}

export default async function ExamDetailPage({ params }: ExamDetailPageProps) {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);

  if (!exam) {
    notFound();
  }

  const initialNowIso = new Date().toISOString();

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <Link
          href="/exams"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Exams</span>
        </Link>
        <span aria-hidden="true" className="text-slate-400">
          /
        </span>
        <span className="truncate font-semibold text-slate-900">{exam.title}</span>
      </nav>

      {/* Hero Card */}
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <CountdownBadge deadlineAt={exam.deadlineAt} initialNowIso={initialNowIso} />
          <CorrectionAlertPill correctionOpen={exam.correctionOpen} />
          {exam.advtNo ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
              {exam.advtNo}
            </span>
          ) : null}
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {exam.title}
        </h1>

        {exam.organization ? (
          <p className="mt-1 text-sm font-medium text-slate-600">{exam.organization}</p>
        ) : null}

        {exam.summary ? (
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700">{exam.summary}</p>
        ) : null}

        {/* Key Date & Vacancy Tiles */}
        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              Application Deadline
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold text-slate-900">
              <time dateTime={exam.deadlineAt}>{formatIndianDate(exam.deadlineAt, true)}</time>
            </dd>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Users className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
              Total Vacancies
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
              {typeof exam.vacancies === 'number' ? formatNumberIn(exam.vacancies) : 'Refer notice'}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Tentative Exam Date
            </dt>
            <dd className="mt-1 text-sm font-bold text-slate-900">
              {exam.examDateTentative ?? 'To be announced'}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Correction Window
            </dt>
            <dd className="mt-1 text-sm font-bold text-slate-900">
              {exam.correctionOpen
                ? exam.correctionEndsAt
                  ? `Open till ${formatIndianDate(exam.correctionEndsAt)}`
                  : 'Currently Open'
                : 'Closed / Not Active'}
            </dd>
          </div>
        </dl>

        {/* Primary CTA Actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href={`/tools/document-validator?exam=${encodeURIComponent(exam.slug)}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            <span>Validate Photo &amp; Signature</span>
          </Link>

          <Link
            href={`/portals?highlight=${encodeURIComponent(exam.portalId)}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-5 py-2.5 text-sm font-semibold text-brand-900 transition hover:border-brand-400 hover:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>Check Live {exam.portalName ?? 'Portal'} Health</span>
          </Link>

          {exam.officialUrl ? (
            <a
              href={exam.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              <span>Official Website</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </header>

      <DisclaimerBanner />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <EligibilityTable eligibility={exam.eligibilityCfg} />
          <DocumentSpecsGrid specs={exam.documentSpecs ?? []} />
        </div>

        {/* Side Column: Fees, Selection Stages & Cyber-Cafe Tips */}
        <aside className="space-y-6">
          {exam.applicationFees && exam.applicationFees.length > 0 ? (
            <section
              aria-labelledby="fees-heading"
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
            >
              <h2 id="fees-heading" className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ReceiptIndianRupee className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Application Fees
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {exam.applicationFees.map((fee) => (
                  <li key={fee.category} className="flex items-start justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{fee.category}</p>
                      {fee.note ? (
                        <p className="mt-0.5 text-xs text-slate-500">{fee.note}</p>
                      ) : null}
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-slate-900">
                      {formatCurrencyInr(fee.amountInr)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {exam.selectionStages && exam.selectionStages.length > 0 ? (
            <section
              aria-labelledby="stages-heading"
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
            >
              <h2 id="stages-heading" className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ListChecks className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Selection Stages
              </h2>
              <ol className="mt-3 space-y-2.5 text-sm text-slate-700">
                {exam.selectionStages.map((stage, idx) => (
                  <li key={stage} className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 font-mono text-[11px] font-bold text-brand-900">
                      {idx + 1}
                    </span>
                    <span>{stage}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {exam.importantInstructions && exam.importantInstructions.length > 0 ? (
            <section
              aria-labelledby="instructions-heading"
              className="rounded-xl border border-slate-200 bg-slate-50 p-5"
            >
              <h2 id="instructions-heading" className="text-sm font-bold text-slate-900">
                Quick Cyber-Cafe Checklist
              </h2>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {exam.importantInstructions.map((note) => (
                  <li key={note} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500"
                      aria-hidden="true"
                    />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {exam.lastUpdatedAt ? (
            <p className="text-center font-mono text-[11px] text-slate-500">
              Parsed snapshot updated: {formatIndianDate(exam.lastUpdatedAt, true)}
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
