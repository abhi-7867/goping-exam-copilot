import { GraduationCap, MapPin, Shield } from 'lucide-react';
import type { EligibilityConfig } from '@/types';
import { formatCategoryLabel, formatIndianDate, normalizeRelaxationEntries } from '@/lib/utils';

interface EligibilityTableProps {
  eligibility: EligibilityConfig;
}

export function EligibilityTable({ eligibility }: EligibilityTableProps) {
  const relaxationRows = normalizeRelaxationEntries(eligibility.relaxation);

  return (
    <section
      aria-labelledby="eligibility-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="eligibility-heading" className="text-lg font-bold tracking-tight text-slate-900">
          Parsed Eligibility &amp; Age Relaxation
        </h2>
        {eligibility.ageCutoffDate ? (
          <span className="inline-flex w-fit items-center rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-medium text-slate-700">
            Age cut-off: {formatIndianDate(eligibility.ageCutoffDate)}
          </span>
        ) : null}
      </div>

      {/* Key summary cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <Shield className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            Base Age Limit (UR)
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
            {eligibility.minAge} – {eligibility.maxAge} years
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            Domicile / Eligibility Region
          </p>
          <p className="mt-1 text-sm font-semibold leading-snug text-slate-900">
            {eligibility.domicile}
          </p>
        </div>
      </div>

      {/* Category Relaxation Table */}
      <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <caption className="sr-only">
            Upper age limit relaxation by reservation category
          </caption>
          <thead className="bg-slate-100">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                Category
              </th>
              <th scope="col" className="px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                Relaxation
              </th>
              <th scope="col" className="px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                Effective Max Age
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {relaxationRows.map((entry) => (
              <tr key={entry.category} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-medium text-slate-900">
                  {formatCategoryLabel(entry.category)}
                  {entry.note ? (
                    <span className="block text-xs font-normal text-slate-500">{entry.note}</span>
                  ) : null}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold tabular-nums text-slate-700 sm:text-sm">
                  {entry.years > 0 ? `+${entry.years} yrs` : 'No relaxation'}
                </td>
                <td className="px-4 py-2.5 font-mono text-sm font-bold tabular-nums text-brand-900">
                  {eligibility.maxAge + entry.years} yrs
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Educational Qualifications */}
      <div className="mt-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <GraduationCap className="h-4 w-4 text-brand-700" aria-hidden="true" />
          Accepted Educational Qualifications
        </h3>
        <ul className="mt-2.5 space-y-2 text-sm text-slate-700">
          {eligibility.degrees.map((degree) => (
            <li
              key={degree}
              className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2"
            >
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-700"
                aria-hidden="true"
              />
              <span>{degree}</span>
            </li>
          ))}
        </ul>
      </div>

      {eligibility.additionalNotes && eligibility.additionalNotes.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950">
          <p className="font-bold">Important Eligibility Notes</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {eligibility.additionalNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
