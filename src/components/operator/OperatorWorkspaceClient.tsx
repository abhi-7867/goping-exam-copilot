'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BatchCandidateItem, ExamSummary, ValidatorDocType } from '@/types';
import {
  getTargetDocumentSpec,
  submitDocValidation,
  trackDocValidationJob,
} from '@/lib/api/documents';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface OperatorWorkspaceClientProps {
  exams: ExamSummary[];
}

export function OperatorWorkspaceClient({ exams }: OperatorWorkspaceClientProps) {
  const [items, setItems] = useState<BatchCandidateItem[]>([]);
  const [candidateLabel, setCandidateLabel] = useState('');
  const [examSlug, setExamSlug] = useState(exams[0]?.slug ?? 'ssc-cgl-2026');
  const [docType, setDocType] = useState<ValidatorDocType>('PHOTO');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isRunningBatch, setIsRunningBatch] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const trackersRef = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    const activeTrackers = trackersRef.current;
    return () => {
      activeTrackers.forEach((stop) => stop());
      activeTrackers.clear();
    };
  }, []);

  const handleAddCandidateJob = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!candidateLabel.trim()) {
      setFormError('Enter a temporary candidate token or label (e.g. Token #104 — Rohit).');
      return;
    }
    if (!selectedFile) {
      setFormError('Select a photo, signature, or PDF file to queue.');
      return;
    }

    const spec = getTargetDocumentSpec(examSlug, docType);
    if (!spec.allowedMimeTypes.includes(selectedFile.type)) {
      setFormError(`Unsupported MIME type. Allowed: ${spec.allowedMimeTypes.join(', ')}.`);
      return;
    }
    if (selectedFile.size > spec.maxUploadBytes) {
      setFormError(
        `File exceeds ${(spec.maxUploadBytes / (1024 * 1024)).toFixed(0)} MB limit.`,
      );
      return;
    }

    const exam = exams.find((ex) => ex.slug === examSlug);
    const newItem: BatchCandidateItem = {
      batchItemId: `batch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      candidateLabel: candidateLabel.trim(),
      examSlug,
      examTitle: exam?.title ?? examSlug,
      docType,
      fileName: selectedFile.name,
      file: selectedFile,
      status: 'READY',
      progress: 0,
      createdAt: new Date().toISOString(),
    };

    setItems((prev) => [newItem, ...prev]);
    setCandidateLabel('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processSingleItem = async (item: BatchCandidateItem) => {
    if (!item.file) {
      setItems((prev) =>
        prev.map((row) =>
          row.batchItemId === item.batchItemId
            ? { ...row, status: 'FAILED', failureReason: 'Source file no longer in memory.' }
            : row,
        ),
      );
      return;
    }

    const spec = getTargetDocumentSpec(item.examSlug, item.docType);
    setItems((prev) =>
      prev.map((row) =>
        row.batchItemId === item.batchItemId
          ? { ...row, status: 'UPLOADING', progress: 10, failureReason: undefined }
          : row,
      ),
    );

    try {
      const job = await submitDocValidation({
        file: item.file,
        examSlug: item.examSlug,
        docType: item.docType,
        spec,
      });

      setItems((prev) =>
        prev.map((row) =>
          row.batchItemId === item.batchItemId
            ? { ...row, jobId: job.jobId, status: job.status, progress: job.progress, before: job.before }
            : row,
        ),
      );

      const prevStop = trackersRef.current.get(item.batchItemId);
      if (prevStop) prevStop();

      const stop = trackDocValidationJob(job, item.file, spec, undefined, (updated) => {
        setItems((prev) =>
          prev.map((row) =>
            row.batchItemId === item.batchItemId
              ? {
                  ...row,
                  status: updated.status,
                  progress: updated.progress,
                  before: updated.before,
                  after: updated.after,
                  downloadUrl: updated.downloadUrl,
                  downloadExpiresAt: updated.downloadExpiresAt,
                  failureReason: updated.failureReason,
                }
              : row,
          ),
        );
        if (updated.status === 'COMPLETED' || updated.status === 'FAILED') {
          trackersRef.current.delete(item.batchItemId);
        }
      });

      trackersRef.current.set(item.batchItemId, stop);
    } catch (err) {
      setItems((prev) =>
        prev.map((row) =>
          row.batchItemId === item.batchItemId
            ? {
                ...row,
                status: 'FAILED',
                progress: 100,
                failureReason:
                  err instanceof ApiError ? err.message : 'Upload failed during batch run.',
              }
            : row,
        ),
      );
    }
  };

  const handleRunPendingBatch = async () => {
    const pending = items.filter((item) => item.status === 'READY' || item.status === 'FAILED');
    if (pending.length === 0) return;

    setIsRunningBatch(true);
    try {
      await Promise.all(pending.map((item) => processSingleItem(item)));
    } finally {
      setIsRunningBatch(false);
    }
  };

  const handleClearCompleted = () => {
    setItems((prev) => {
      prev.forEach((item) => {
        if (item.status === 'COMPLETED') {
          if (item.downloadUrl?.startsWith('blob:')) URL.revokeObjectURL(item.downloadUrl);
          if (item.before?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(item.before.previewUrl);
        }
      });
      return prev.filter((item) => item.status !== 'COMPLETED');
    });
  };

  const handleClearAll = () => {
    trackersRef.current.forEach((stop) => stop());
    trackersRef.current.clear();
    items.forEach((item) => {
      if (item.downloadUrl?.startsWith('blob:')) URL.revokeObjectURL(item.downloadUrl);
      if (item.before?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(item.before.previewUrl);
    });
    setItems([]);
  };

  const handleRemoveItem = (batchItemId: string) => {
    const stop = trackersRef.current.get(batchItemId);
    if (stop) {
      stop();
      trackersRef.current.delete(batchItemId);
    }
    setItems((prev) => prev.filter((row) => row.batchItemId !== batchItemId));
  };

  const stats = {
    total: items.length,
    ready: items.filter((i) => i.status === 'READY').length,
    active: items.filter((i) => i.status === 'UPLOADING' || i.status === 'QUEUED' || i.status === 'PROCESSING').length,
    completed: items.filter((i) => i.status === 'COMPLETED').length,
    failed: items.filter((i) => i.status === 'FAILED').length,
  };

  return (
    <div className="space-y-6">
      <aside className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-700">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
        <p>
          <strong>Temporary Session Queue:</strong> Candidate files stay strictly in browser memory
          for this session and are never persisted to <code className="font-mono">localStorage</code>.
          Server copies auto-delete after ~24 hours. Do not enter candidate portal passwords or OTPs.
        </p>
      </aside>

      {/* Queue Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card">
          <p className="text-xs text-slate-600">Queued Total</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card">
          <p className="text-xs text-slate-600">Ready</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-800">{stats.ready}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 shadow-card">
          <p className="text-xs text-amber-900">Processing</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-900">{stats.active}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 shadow-card">
          <p className="text-xs text-emerald-900">Completed</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-900">{stats.completed}</p>
        </div>
        <div className="col-span-2 rounded-xl border border-red-200 bg-red-50 p-3.5 shadow-card sm:col-span-1">
          <p className="text-xs text-red-900">Failed</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-900">{stats.failed}</p>
        </div>
      </div>

      {/* Add Candidate Job Form */}
      <form
        onSubmit={handleAddCandidateJob}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
      >
        <h2 className="text-base font-bold text-slate-900">Add Candidate File to Batch Queue</h2>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="op-label" className="block text-xs font-semibold text-slate-700">
              Candidate Token / Label
            </label>
            <input
              id="op-label"
              type="text"
              value={candidateLabel}
              onChange={(e) => setCandidateLabel(e.target.value)}
              placeholder="e.g. Token #12 — Pooja K."
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor="op-exam" className="block text-xs font-semibold text-slate-700">
              Target Exam
            </label>
            <select
              id="op-exam"
              value={examSlug}
              onChange={(e) => setExamSlug(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {exams.map((exam) => (
                <option key={exam.id} value={exam.slug}>
                  {exam.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="op-doctype" className="block text-xs font-semibold text-slate-700">
              Document Type
            </label>
            <select
              id="op-doctype"
              value={docType}
              onChange={(e) => setDocType(e.target.value as ValidatorDocType)}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              <option value="PHOTO">Photo</option>
              <option value="SIGNATURE">Signature</option>
              <option value="PDF_CERTIFICATE">PDF Certificate</option>
            </select>
          </div>

          <div>
            <label htmlFor="op-file" className="block text-xs font-semibold text-slate-700">
              File
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                ref={fileInputRef}
                id="op-file"
                type="file"
                accept={docType === 'PDF_CERTIFICATE' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'}
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              <label
                htmlFor="op-file"
                className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 truncate rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{selectedFile ? selectedFile.name : 'Choose File'}</span>
              </label>
            </div>
          </div>
        </div>

        {formError ? (
          <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
            {formError}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-4 text-xs font-bold text-brand-900 hover:bg-brand-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add to Batch Queue</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRunningBatch || stats.ready + stats.failed === 0}
              onClick={() => void handleRunPendingBatch()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-brand-800 px-4 text-xs font-bold text-white hover:bg-brand-900 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Process All Ready ({stats.ready + stats.failed})</span>
            </button>

            <button
              type="button"
              disabled={stats.completed === 0}
              onClick={handleClearCompleted}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>Clear Completed</span>
            </button>

            {stats.total > 0 ? (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            ) : null}
          </div>
        </div>
      </form>

      {/* Active Batch List */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
        {items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">Your batch queue is empty</p>
            <p className="mt-1 text-xs text-slate-500">
              Add candidate photo, signature, or PDF jobs above to process them together in one session.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {items.map((item) => (
              <li
                key={item.batchItemId}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.candidateLabel}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {item.docType}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                        item.status === 'COMPLETED' &&
                          'border-emerald-300 bg-emerald-50 text-emerald-900',
                        item.status === 'FAILED' && 'border-red-300 bg-red-50 text-red-900',
                        item.status === 'READY' && 'border-slate-300 bg-slate-100 text-slate-700',
                        (item.status === 'UPLOADING' ||
                          item.status === 'QUEUED' ||
                          item.status === 'PROCESSING') &&
                          'border-amber-300 bg-amber-50 text-amber-950',
                      )}
                    >
                      {item.status === 'COMPLETED' ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : item.status === 'FAILED' ? (
                        <AlertCircle className="h-3 w-3" aria-hidden="true" />
                      ) : item.status === 'READY' ? null : (
                        <RefreshCw className="h-3 w-3 motion-safe:animate-spin" aria-hidden="true" />
                      )}
                      <span>{item.status}</span>
                    </span>
                  </div>

                  <p className="truncate text-xs text-slate-600">
                    {item.examTitle} • <span className="font-mono">{item.fileName}</span>
                  </p>

                  <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        item.status === 'FAILED'
                          ? 'bg-red-600'
                          : item.status === 'COMPLETED'
                            ? 'bg-emerald-600'
                            : 'bg-brand-700',
                      )}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>

                  {item.after ? (
                    <p className="font-mono text-[11px] text-emerald-800">
                      Fixed: {item.before?.sizeKb} KB → {item.after.sizeKb} KB ({item.after.width}×{item.after.height} px, {item.after.dpi} DPI)
                    </p>
                  ) : null}

                  {item.failureReason ? (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      Error: {item.failureReason}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.status === 'COMPLETED' && item.downloadUrl ? (
                    <a
                      href={item.downloadUrl}
                      download={`${item.candidateLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}-${item.docType.toLowerCase()}.${item.docType === 'PDF_CERTIFICATE' ? 'pdf' : 'jpg'}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-brand-800 px-3 text-xs font-bold text-white hover:bg-brand-900"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download</span>
                    </a>
                  ) : null}

                  {(item.status === 'READY' || item.status === 'FAILED') ? (
                    <button
                      type="button"
                      onClick={() => void processSingleItem(item)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-3 text-xs font-bold text-brand-900 hover:bg-brand-100"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>{item.status === 'FAILED' ? 'Retry' : 'Run'}</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.batchItemId)}
                    aria-label={`Remove ${item.candidateLabel}`}
                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
