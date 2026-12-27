import { Camera, FileText, Fingerprint, IdCard, PenTool } from 'lucide-react';
import type { DocumentSpecItem } from '@/types';

interface DocumentSpecsGridProps {
  specs?: DocumentSpecItem[];
}

const DOC_ICONS: Record<DocumentSpecItem['docType'], typeof Camera> = {
  PHOTO: Camera,
  SIGNATURE: PenTool,
  LEFT_THUMB: Fingerprint,
  HANDWRITTEN_DECLARATION: FileText,
  ID_PROOF: IdCard,
  CERTIFICATE: FileText,
};

export function DocumentSpecsGrid({ specs = [] }: DocumentSpecsGridProps) {
  return (
    <section
      aria-labelledby="document-specs-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="document-specs-heading" className="text-lg font-bold tracking-tight text-slate-900">
          Required Photo, Signature &amp; Document Specs
        </h2>
        <p className="text-xs text-slate-600">
          Check dimensions and KB size limits before uploading to avoid form rejection.
        </p>
      </div>

      {specs.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600">
          Detailed upload specs are being synced for this notification. Refer to the official advertisement before uploading.
        </p>
      ) : (
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {specs.map((spec) => {
          const Icon = DOC_ICONS[spec.docType] ?? FileText;
          const formats = spec.formats ?? [];
          const rules = spec.rules ?? [];
          return (
            <article
              key={`${spec.docType}-${spec.label}`}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{spec.label}</h3>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      {formats.join(' / ')}
                      {spec.dpi ? ` • ${spec.dpi}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                  <dt className="text-[11px] text-slate-500">File Size</dt>
                  <dd className="mt-0.5 font-mono font-bold tabular-nums text-slate-900">
                    {spec.minSizeKb} – {spec.maxSizeKb} KB
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                  <dt className="text-[11px] text-slate-500">Dimensions</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{spec.dimensions}</dd>
                </div>
              </dl>

              {rules.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {rules.map((rule) => (
                    <li key={rule} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                        aria-hidden="true"
                      />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
      )}
    </section>
  );
}
