'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  FileText,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import type { CropRect, DocValidationJob, ExamSummary, ValidatorDocType } from '@/types';
import { HeroRadarVisual } from '@/components/layout/HeroRadarVisual';
import { useToast } from '@/components/providers/ToastProvider';
import { OrgEmblem } from '@/components/ui/OrgEmblem';
import {
  getTargetDocumentSpec,
  submitDocValidation,
  trackDocValidationJob,
} from '@/lib/api/documents';
import { ApiError } from '@/lib/api/client';
import { cn, formatIndianDate } from '@/lib/utils';
import { AspectRatioCropper } from './AspectRatioCropper';

interface DocumentValidatorClientProps {
  exams: ExamSummary[];
  initialExamSlug?: string;
}

const DOC_TYPE_OPTIONS: Array<{ value: ValidatorDocType; label: string }> = [
  { value: 'PHOTO', label: 'Passport Photo' },
  { value: 'SIGNATURE', label: 'Signature' },
  { value: 'PDF_CERTIFICATE', label: 'PDF Certificate' },
];

export function DocumentValidatorClient({
  exams,
  initialExamSlug,
}: DocumentValidatorClientProps) {
  const { toast } = useToast();
  const defaultSlug =
    exams.find((e) => e.slug === initialExamSlug)?.slug ?? exams[0]?.slug ?? 'ssc-cgl-2026';

  const [examSlug, setExamSlug] = useState(defaultSlug);
  const [examMenuOpen, setExamMenuOpen] = useState(false);
  const [examQuery, setExamQuery] = useState('');
  const [docType, setDocType] = useState<ValidatorDocType>('PHOTO');
  const [file, setFile] = useState<File | null>(null);
  const [fileDims, setFileDims] = useState<{ w: number; h: number } | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<CropRect | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<DocValidationJob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const stopTrackingRef = useRef<(() => void) | null>(null);

  const selectedExam = useMemo(
    () => exams.find((e) => e.slug === examSlug) ?? exams[0],
    [exams, examSlug],
  );

  const filteredExams = useMemo(() => {
    const q = examQuery.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.organization ?? '').toLowerCase().includes(q),
    );
  }, [exams, examQuery]);

  const targetSpec = useMemo(
    () => getTargetDocumentSpec(examSlug, docType),
    [examSlug, docType],
  );

  const isPdf = docType === 'PDF_CERTIFICATE';

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExamMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  useEffect(() => {
    return () => {
      if (stopTrackingRef.current) stopTrackingRef.current();
      if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetUpload = useCallback(() => {
    if (stopTrackingRef.current) {
      stopTrackingRef.current();
      stopTrackingRef.current = null;
    }
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    setFile(null);
    setFileDims(null);
    setSourcePreviewUrl(null);
    setCropRect(undefined);
    setClientError(null);
    setActiveJob(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [sourcePreviewUrl]);

  const handleSelectFile = (selected: File | null) => {
    setClientError(null);
    setActiveJob(null);
    setFileDims(null);
    if (!selected) return;

    if (!targetSpec.allowedMimeTypes.includes(selected.type)) {
      setClientError(
        `Unsupported MIME type (${selected.type || 'unknown'}). Allowed: ${targetSpec.allowedMimeTypes.join(', ')}.`,
      );
      return;
    }

    if (selected.size > targetSpec.maxUploadBytes) {
      const capMb = (targetSpec.maxUploadBytes / (1024 * 1024)).toFixed(0);
      setClientError(
        `File exceeds ${capMb} MB limit (${(selected.size / (1024 * 1024)).toFixed(2)} MB selected).`,
      );
      return;
    }

    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);

    setFile(selected);
    if (!isPdf) {
      const url = URL.createObjectURL(selected);
      setSourcePreviewUrl(url);
      const probe = new Image();
      probe.onload = () => setFileDims({ w: probe.naturalWidth, h: probe.naturalHeight });
      probe.src = url;
    } else {
      setSourcePreviewUrl(null);
    }
    setCropRect(undefined);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleSelectFile(e.dataTransfer.files?.[0] ?? null);
  };

  const handleSubmitValidation = async () => {
    if (!file) return;
    setClientError(null);
    setIsSubmitting(true);

    if (stopTrackingRef.current) {
      stopTrackingRef.current();
      stopTrackingRef.current = null;
    }

    try {
      const job = await submitDocValidation({
        file,
        examSlug,
        docType,
        cropRect: isPdf ? undefined : cropRect,
        spec: targetSpec,
      });

      setActiveJob(job);
      stopTrackingRef.current = trackDocValidationJob(
        job,
        file,
        targetSpec,
        isPdf ? undefined : cropRect,
        (updated) => {
          setActiveJob(updated);
          if (updated.status === 'COMPLETED') {
            toast('Document auto-fixed & ready', {
              description: `${updated.after?.sizeKb ?? '?'} KB • ${updated.after?.width}×${updated.after?.height} px`,
              tone: 'success',
            });
          } else if (updated.status === 'FAILED') {
            toast('Validation failed', {
              description: updated.failureReason,
              tone: 'error',
            });
          }
        },
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Failed to submit document for validation. Please retry.';
      setClientError(msg);
      toast('Upload failed', { description: msg, tone: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Real-time client validation ticks for Left Spec Requirements Grid
  const fileSizeKb = file ? Math.max(1, Math.round(file.size / 1024)) : null;
  const sizeOk =
    fileSizeKb !== null ? fileSizeKb >= targetSpec.minKb && fileSizeKb <= targetSpec.maxKb : null;
  const dimsOk =
    fileDims !== null ? fileDims.w === targetSpec.width && fileDims.h === targetSpec.height : null;
  const ratioOk =
    fileDims !== null
      ? Math.abs(fileDims.w / fileDims.h - targetSpec.aspectRatio) <= 0.08
      : null;

  const jobInFlight =
    isSubmitting ||
    activeJob?.status === 'UPLOADING' ||
    activeJob?.status === 'QUEUED' ||
    activeJob?.status === 'PROCESSING';

  return (
    <div className="space-y-4">
      {/* Compact Emerald Auto-Delete Privacy Strip */}
      <aside className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2 text-[11px] text-emerald-800 dark:text-emerald-200/90">
        <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
        <p>
          <strong>24h Auto-Delete:</strong> Magic-byte inspection runs server-side; uploaded files
          are automatically purged after ~24 hours.
        </p>
      </aside>

      {/* Pro Split-Pane Studio Workspace (40% Controls / 60% Interactive Canvas) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT CONTROL PANEL (40%) */}
        <section className="gp-card space-y-5 p-5 lg:col-span-5">
          {/* Searchable Target Exam Dropdown */}
          <div ref={dropdownRef} className="relative">
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Target Exam Profile
            </span>
            <button
              type="button"
              onClick={() => setExamMenuOpen((open) => !open)}
              aria-expanded={examMenuOpen}
              className="gp-recessed mt-1.5 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:border-indigo-500/40"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {selectedExam ? (
                  <OrgEmblem idOrName={selectedExam.portalId} className="h-8 w-8 rounded-lg" />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {selectedExam?.title ?? 'Select exam'}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">
                    {selectedExam?.organization ?? ''}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-zinc-400 transition-transform',
                  examMenuOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>

            {examMenuOpen ? (
              <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-[#161821]">
                <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
                  <Search className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  <input
                    type="text"
                    value={examQuery}
                    onChange={(e) => setExamQuery(e.target.value)}
                    placeholder="Search exam..."
                    autoFocus
                    className="w-full bg-transparent text-xs text-slate-900 placeholder:text-zinc-500 focus:outline-none dark:text-zinc-100"
                  />
                </div>
                <ul className="max-h-60 overflow-y-auto p-1.5">
                  {filteredExams.map((exam) => {
                    const active = exam.slug === examSlug;
                    return (
                      <li key={exam.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setExamSlug(exam.slug);
                            setActiveJob(null);
                            setExamMenuOpen(false);
                            setExamQuery('');
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition',
                            active
                              ? 'bg-indigo-500/15 font-semibold text-indigo-700 dark:text-indigo-200'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/5',
                          )}
                        >
                          <OrgEmblem idOrName={exam.portalId} className="h-6 w-6 rounded-md" />
                          <span className="truncate">{exam.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>

          {/* Sliding Segmented Control: Photo | Signature | PDF */}
          <div>
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Document Type
            </span>
            <div
              role="group"
              aria-label="Document type"
              className="gp-recessed mt-1.5 grid grid-cols-3 gap-1 rounded-xl p-1"
            >
              {DOC_TYPE_OPTIONS.map((opt) => {
                const active = docType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (opt.value !== docType) {
                        resetUpload();
                        setDocType(opt.value);
                      }
                    }}
                    className={cn(
                      'relative min-h-[36px] rounded-lg px-2 text-[11px] font-semibold transition-colors',
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200',
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="doc-type-segment"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg border border-indigo-400/40 bg-white shadow-sm dark:bg-indigo-500/20"
                      />
                    ) : null}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Spec Requirements Grid with Real-Time Ticks */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Target Spec Requirements
              </span>
              {file ? (
                <span className="font-mono text-[10px] text-zinc-400">
                  Input: {fileSizeKb} KB{fileDims ? ` • ${fileDims.w}×${fileDims.h}` : ''}
                </span>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 gap-2.5">
              <div className="gp-recessed rounded-xl p-3">
                <dt className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                  <span>Dimensions</span>
                  {dimsOk === true ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-label="Passes" />
                  ) : dimsOk === false ? (
                    <XCircle className="h-3.5 w-3.5 text-amber-400" aria-label="Will auto-resize" />
                  ) : null}
                </dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {targetSpec.width} × {targetSpec.height} px
                </dd>
              </div>

              <div className="gp-recessed rounded-xl p-3">
                <dt className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                  <span>Allowed Size</span>
                  {sizeOk === true ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-label="Passes" />
                  ) : sizeOk === false ? (
                    <XCircle className="h-3.5 w-3.5 text-rose-400" aria-label="Will auto-compress" />
                  ) : null}
                </dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {targetSpec.minKb}–{targetSpec.maxKb} KB
                </dd>
              </div>

              <div className="gp-recessed rounded-xl p-3">
                <dt className="text-[10px] uppercase tracking-wider text-zinc-500">Target DPI</dt>
                <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {targetSpec.dpi} DPI
                </dd>
              </div>

              <div className="gp-recessed rounded-xl p-3">
                <dt className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                  <span>Aspect Ratio</span>
                  {ratioOk === true ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-label="Passes" />
                  ) : ratioOk === false ? (
                    <XCircle className="h-3.5 w-3.5 text-amber-400" aria-label="Crop required" />
                  ) : null}
                </dt>
                <dd className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                  {targetSpec.aspectRatioLabel}
                </dd>
              </div>
            </dl>
          </div>

          {/* Checklist Notes */}
          <ul className="space-y-1.5 border-t border-slate-200/80 pt-4 text-xs text-zinc-500 dark:border-white/[0.06] dark:text-zinc-400">
            {targetSpec.notes.map((note) => (
              <li key={note} className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
                <span>{note}</span>
              </li>
            ))}
          </ul>

          {/* Primary Action in Control Panel when file ready */}
          {file ? (
            <div className="flex gap-2 border-t border-slate-200/80 pt-4 dark:border-white/[0.06]">
              <button
                type="button"
                disabled={jobInFlight}
                onClick={() => void handleSubmitValidation()}
                className="gp-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-60"
              >
                {jobInFlight ? (
                  <>
                    <RefreshCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    <span>Auto-Fix &amp; Validate</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetUpload}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-zinc-300 dark:hover:bg-white/5"
              >
                Reset
              </button>
            </div>
          ) : null}
        </section>

        {/* RIGHT INTERACTIVE STUDIO CANVAS (60%) */}
        <section className="gp-card flex flex-col justify-between p-5 lg:col-span-7">
          <input
            ref={fileInputRef}
            type="file"
            accept={targetSpec.allowedMimeTypes.join(',')}
            onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
            className="sr-only"
            id="doc-file-input"
          />

          {!file ? (
            /* Dotted-Grid Empty Dropzone Canvas with Subtle 3D Radar Accent */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'gp-dot-grid flex min-h-[420px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all duration-200',
                isDragging
                  ? 'border-cyan-400 bg-cyan-500/[0.06] shadow-glow-cyan'
                  : 'border-slate-300 bg-slate-50/40 hover:border-indigo-400/60 dark:border-white/15 dark:bg-[#0D0E12]/70',
              )}
            >
              <HeroRadarVisual size="sm" className="mb-4" />

              <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                Drop your {targetSpec.label.toLowerCase()} onto the studio canvas
              </h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Supports {isPdf ? 'PDF' : 'JPG, PNG, or WebP'} up to{' '}
                {(targetSpec.maxUploadBytes / (1024 * 1024)).toFixed(0)} MB. Backend magic-byte
                inspection verifies the real file signature.
              </p>

              <label
                htmlFor="doc-file-input"
                className="gp-btn-primary mt-6 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-5 text-xs"
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                <span>Browse from Device</span>
              </label>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Canvas Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-white/[0.06]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-zinc-200">
                    {file.name}
                  </span>
                </div>
                <label
                  htmlFor="doc-file-input"
                  className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-zinc-300 dark:hover:bg-white/5"
                >
                  Replace file
                </label>
              </div>

              {!isPdf && sourcePreviewUrl ? (
                <AspectRatioCropper
                  imageUrl={sourcePreviewUrl}
                  targetAspectRatio={targetSpec.aspectRatio}
                  targetWidth={targetSpec.width}
                  targetHeight={targetSpec.height}
                  onCropChange={setCropRect}
                />
              ) : (
                <div className="gp-recessed flex items-center gap-3 rounded-xl p-5">
                  <FileText className="h-10 w-10 shrink-0 text-rose-400" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {file.name}
                    </p>
                    <p className="font-mono text-xs text-zinc-400">
                      {fileSizeKb} KB • Will validate &amp; target {targetSpec.minKb}–{targetSpec.maxKb} KB
                    </p>
                  </div>
                </div>
              )}

              {/* Async Job Tracker + Before vs After Bar */}
              {activeJob ? (
                <div
                  aria-live="polite"
                  className="gp-recessed space-y-4 rounded-xl p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-zinc-400">
                      JOB {activeJob.jobId}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                        activeJob.status === 'COMPLETED' &&
                          'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
                        activeJob.status === 'FAILED' &&
                          'border-rose-500/40 bg-rose-500/15 text-rose-400',
                        (activeJob.status === 'QUEUED' ||
                          activeJob.status === 'PROCESSING' ||
                          activeJob.status === 'UPLOADING') &&
                          'border-amber-500/40 bg-amber-500/15 text-amber-300',
                      )}
                    >
                      {activeJob.status}
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        activeJob.status === 'FAILED'
                          ? 'bg-rose-500'
                          : activeJob.status === 'COMPLETED'
                            ? 'bg-emerald-500'
                            : 'bg-gradient-to-r from-indigo-500 to-cyan-400',
                      )}
                      style={{ width: `${activeJob.progress}%` }}
                    />
                  </div>

                  {activeJob.status === 'FAILED' ? (
                    <p role="alert" className="text-xs font-semibold text-rose-400">
                      {activeJob.failureReason ?? 'Validation failed.'}
                    </p>
                  ) : null}

                  {activeJob.status === 'COMPLETED' && activeJob.after ? (
                    <div className="space-y-4">
                      {/* Side-by-Side Before vs After Metrics Comparison */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-white/10 bg-[#09090B]/70 p-3">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                            Before
                          </span>
                          <p className="mt-1 font-mono text-sm font-bold text-zinc-300">
                            {activeJob.before.sizeKb} KB • {activeJob.before.width}×{activeJob.before.height} px • {activeJob.before.dpi} DPI
                          </p>
                        </div>

                        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] p-3">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                            After (Compliant)
                          </span>
                          <p className="mt-1 font-mono text-sm font-bold text-emerald-300">
                            {activeJob.after.sizeKb} KB • {activeJob.after.width}×{activeJob.after.height} px • {activeJob.after.dpi} DPI
                          </p>
                        </div>
                      </div>

                      {activeJob.downloadUrl ? (
                        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 sm:flex-row sm:items-center">
                          <div>
                            <p className="text-xs font-bold text-white">
                              Ready for portal upload
                            </p>
                            {activeJob.downloadExpiresAt ? (
                              <p className="font-mono text-[10px] text-indigo-300">
                                Link expires {formatIndianDate(activeJob.downloadExpiresAt, true)}
                              </p>
                            ) : null}
                          </div>
                          <a
                            href={activeJob.downloadUrl}
                            download={`goping-${examSlug}-${docType.toLowerCase()}.${isPdf ? 'pdf' : 'jpg'}`}
                            className="gp-btn-primary inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs sm:w-auto"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            <span>Auto-Fix &amp; Download</span>
                          </a>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          {clientError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-400"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{clientError}</span>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
