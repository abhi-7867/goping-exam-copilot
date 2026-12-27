import type {
  CropRect,
  DocFileMetrics,
  DocValidationEvent,
  DocValidationJob,
  DocumentTargetSpec,
  ValidatorDocType,
} from '@/types';
import { getExamSpecificTargetSpec } from '@/lib/mocks/part2-data';
import { apiClient } from './client';
import { API_BASE_URL, USE_MOCKS } from './config';

export function getTargetDocumentSpec(
  examSlug: string,
  docType: ValidatorDocType,
): DocumentTargetSpec {
  return getExamSpecificTargetSpec(examSlug, docType);
}

export interface SubmitDocValidationParams {
  file: File;
  examSlug: string;
  docType: ValidatorDocType;
  cropRect?: CropRect;
  spec: DocumentTargetSpec;
}

/**
 * Performs a real client-side canvas crop & JPEG compression when NEXT_PUBLIC_USE_MOCKS=true
 * so developers can verify the interactive cropper, Before vs After KB comparison, and
 * pre-signed download flow without a running image-worker backend.
 */
async function buildMockFixedImageResult(
  file: File,
  spec: DocumentTargetSpec,
  cropRect?: CropRect,
): Promise<{ before: DocFileMetrics; after: DocFileMetrics; downloadUrl: string }> {
  const objectUrl = URL.createObjectURL(file);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode uploaded image.'));
    el.src = objectUrl;
  });

  const before: DocFileMetrics = {
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
    width: img.naturalWidth,
    height: img.naturalHeight,
    dpi: 72,
    mimeType: file.type || 'image/jpeg',
    previewUrl: objectUrl,
  };

  const sx = cropRect ? Math.round(cropRect.x * img.naturalWidth) : 0;
  const sy = cropRect ? Math.round(cropRect.y * img.naturalHeight) : 0;
  const sw = cropRect ? Math.max(1, Math.round(cropRect.width * img.naturalWidth)) : img.naturalWidth;
  const sh = cropRect ? Math.max(1, Math.round(cropRect.height * img.naturalHeight)) : img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas unavailable.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Iteratively tune JPEG quality to hit target [minKb, maxKb] window
  let quality = 0.88;
  let blob: Blob | null = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    );
    if (!blob) break;
    const sizeKb = blob.size / 1024;
    if (sizeKb <= spec.maxKb && sizeKb >= spec.minKb * 0.8) {
      break;
    }
    if (sizeKb > spec.maxKb) {
      quality = Math.max(0.25, quality - 0.12);
    } else {
      quality = Math.min(0.96, quality + 0.06);
      break;
    }
  }

  if (!blob) {
    throw new Error('Could not encode processed JPEG output.');
  }

  const fixedUrl = URL.createObjectURL(blob);
  const after: DocFileMetrics = {
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    width: spec.width,
    height: spec.height,
    dpi: spec.dpi,
    mimeType: 'image/jpeg',
    previewUrl: fixedUrl,
  };

  return { before, after, downloadUrl: fixedUrl };
}

export async function submitDocValidation(
  params: SubmitDocValidationParams,
): Promise<DocValidationJob> {
  if (USE_MOCKS) {
    const now = new Date().toISOString();
    const isPdf = params.docType === 'PDF_CERTIFICATE';

    const beforeMetrics: DocFileMetrics = {
      sizeKb: Math.max(1, Math.round(params.file.size / 1024)),
      width: isPdf ? 1654 : 1200,
      height: isPdf ? 2339 : 1600,
      dpi: isPdf ? 300 : 72,
      mimeType: params.file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
      previewUrl: isPdf ? undefined : URL.createObjectURL(params.file),
    };

    return {
      jobId: `mock-doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      examSlug: params.examSlug,
      docType: params.docType,
      status: 'QUEUED',
      progress: 15,
      originalFileName: params.file.name,
      before: beforeMetrics,
      createdAt: now,
    };
  }

  const formData = new FormData();
  formData.append('file', params.file);
  formData.append('examSlug', params.examSlug);
  formData.append('docType', params.docType);
  if (params.cropRect) {
    formData.append('cropRect', JSON.stringify(params.cropRect));
  }

  return apiClient.post<DocValidationJob>('/api/v1/docs/validate-and-fix', formData, {
    timeoutMs: 30_000,
  });
}

/**
 * Tracks an async document validation/auto-fix job.
 * - Real backend: listens to SSE `doc.validation.completed` / `doc.validation.failed`
 *   with automatic polling fallback.
 * - Mock mode: performs real canvas cropping/resizing and emits progress -> completed events.
 */
export function trackDocValidationJob(
  initialJob: DocValidationJob,
  sourceFile: File,
  spec: DocumentTargetSpec,
  cropRect: CropRect | undefined,
  onUpdate: (job: DocValidationJob) => void,
): () => void {
  if (USE_MOCKS) {
    let cancelled = false;
    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        onUpdate({ ...initialJob, status: 'PROCESSING', progress: 55 });
      }, 650),
    );

    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        void (async () => {
          try {
            if (spec.docType === 'PDF_CERTIFICATE') {
              const copyUrl = URL.createObjectURL(sourceFile);
              const compressedKb = Math.max(
                spec.minKb,
                Math.min(spec.maxKb - 15, Math.round(initialJob.before.sizeKb * 0.42)),
              );
              const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
              if (cancelled) return;
              onUpdate({
                ...initialJob,
                status: 'COMPLETED',
                progress: 100,
                after: {
                  sizeKb: compressedKb,
                  width: spec.width,
                  height: spec.height,
                  dpi: spec.dpi,
                  mimeType: 'application/pdf',
                },
                downloadUrl: copyUrl,
                downloadExpiresAt: expiresAt,
                completedAt: new Date().toISOString(),
              });
              return;
            }

            const result = await buildMockFixedImageResult(sourceFile, spec, cropRect);
            if (cancelled) return;

            const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
            onUpdate({
              ...initialJob,
              status: 'COMPLETED',
              progress: 100,
              before: result.before,
              after: result.after,
              downloadUrl: result.downloadUrl,
              downloadExpiresAt: expiresAt,
              completedAt: new Date().toISOString(),
            });
          } catch (err) {
            if (cancelled) return;
            onUpdate({
              ...initialJob,
              status: 'FAILED',
              progress: 100,
              failureReason:
                err instanceof Error ? err.message : 'Mock image processing failed.',
              completedAt: new Date().toISOString(),
            });
          }
        })();
      }, 1550),
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }

  let disposed = false;
  let source: EventSource | null = null;
  let pollTimer: number | null = null;

  const cleanup = () => {
    disposed = true;
    if (source) {
      source.close();
      source = null;
    }
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const handleTerminalOrUpdate = (job: DocValidationJob) => {
    if (disposed) return;
    onUpdate(job);
    if (job.status === 'COMPLETED' || job.status === 'FAILED') {
      cleanup();
    }
  };

  const startPollingFallback = () => {
    if (disposed || pollTimer !== null) return;
    pollTimer = window.setInterval(() => {
      void (async () => {
        try {
          const latest = await apiClient.get<DocValidationJob>(
            `/api/v1/docs/jobs/${encodeURIComponent(initialJob.jobId)}`,
          );
          handleTerminalOrUpdate(latest);
        } catch {
          // Retain current progress indicator during transient mobile hiccups.
        }
      })();
    }, 2_500);
  };

  try {
    source = new EventSource(
      `${API_BASE_URL}/api/v1/stream/docs/${encodeURIComponent(initialJob.jobId)}`,
      { withCredentials: true },
    );

    const onEvent = (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as Partial<DocValidationEvent> & Partial<DocValidationJob>;
        const job = parsed.payload && parsed.payload.jobId ? parsed.payload : (parsed as DocValidationJob);
        if (job.jobId) {
          handleTerminalOrUpdate(job);
        }
      } catch {
        // Ignore malformed SSE chunks safely.
      }
    };

    source.addEventListener('doc.validation.completed', onEvent as EventListener);
    source.addEventListener('doc.validation.failed', onEvent as EventListener);
    source.addEventListener('doc.validation.progress', onEvent as EventListener);
    source.onmessage = onEvent;

    source.onerror = () => {
      if (source) {
        source.close();
        source = null;
      }
      startPollingFallback();
    };
  } catch {
    startPollingFallback();
  }

  return cleanup;
}
