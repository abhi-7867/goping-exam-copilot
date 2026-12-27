'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Move, ZoomIn } from 'lucide-react';
import type { CropRect } from '@/types';

interface AspectRatioCropperProps {
  imageUrl: string;
  targetAspectRatio: number;
  targetWidth: number;
  targetHeight: number;
  onCropChange: (rect: CropRect) => void;
}

function computeFittedRect(
  naturalW: number,
  naturalH: number,
  targetAspect: number,
  scale = 0.85,
  centerX = 0.5,
  centerY = 0.5,
): CropRect {
  const imageAspect = naturalW / naturalH;
  let maxW = 1;
  let maxH = 1;

  if (imageAspect > targetAspect) {
    maxH = 1;
    maxW = targetAspect / imageAspect;
  } else {
    maxW = 1;
    maxH = imageAspect / targetAspect;
  }

  const clampedScale = Math.max(0.3, Math.min(1, scale));
  const width = maxW * clampedScale;
  const height = maxH * clampedScale;

  const x = Math.max(0, Math.min(1 - width, centerX - width / 2));
  const y = Math.max(0, Math.min(1 - height, centerY - height / 2));

  return { x, y, width, height };
}

export function AspectRatioCropper({
  imageUrl,
  targetAspectRatio,
  targetWidth,
  targetHeight,
  onCropChange,
}: AspectRatioCropperProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startRect: CropRect;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoomScale, setZoomScale] = useState(0.85);
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });

  const updateCrop = useCallback(
    (next: CropRect) => {
      setCropRect(next);
      onCropChange(next);
    },
    [onCropChange],
  );

  useEffect(() => {
    if (!naturalSize) return;
    updateCrop(computeFittedRect(naturalSize.w, naturalSize.h, targetAspectRatio, zoomScale, 0.5, 0.5));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naturalSize, targetAspectRatio]);

  useEffect(() => {
    const img = imgRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas || !naturalSize) return;

    const maxPreview = 148;
    let pw = maxPreview;
    let ph = Math.round(pw / targetAspectRatio);
    if (ph > maxPreview) {
      ph = maxPreview;
      pw = Math.round(ph * targetAspectRatio);
    }

    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pw, ph);
    ctx.drawImage(
      img,
      cropRect.x * naturalSize.w,
      cropRect.y * naturalSize.h,
      cropRect.width * naturalSize.w,
      cropRect.height * naturalSize.h,
      0,
      0,
      pw,
      ph,
    );
  }, [cropRect, naturalSize, targetAspectRatio]);

  const handleZoomChange = (nextScale: number) => {
    setZoomScale(nextScale);
    if (!naturalSize) return;
    const cx = cropRect.x + cropRect.width / 2;
    const cy = cropRect.y + cropRect.height / 2;
    updateCrop(computeFittedRect(naturalSize.w, naturalSize.h, targetAspectRatio, nextScale, cx, cy));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startRect: cropRect,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const container = containerRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !container) return;

    const bounds = container.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    const dx = (e.clientX - drag.startClientX) / bounds.width;
    const dy = (e.clientY - drag.startClientY) / bounds.height;

    updateCrop({
      ...drag.startRect,
      x: Math.max(0, Math.min(1 - drag.startRect.width, drag.startRect.x + dx)),
      y: Math.max(0, Math.min(1 - drag.startRect.height, drag.startRect.y + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleKeyMove = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.05 : 0.015;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    updateCrop({
      ...cropRect,
      x: Math.max(0, Math.min(1 - cropRect.width, cropRect.x + dx)),
      y: Math.max(0, Math.min(1 - cropRect.height, cropRect.y + dy)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-400">
          <Move className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
          Drag frame or use arrow keys
        </span>
        <span className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
          Ratio {targetAspectRatio.toFixed(2)}:1 locked
        </span>
      </div>

      <div className="flex justify-center overflow-hidden rounded-xl border border-white/10 bg-[#050608] p-3">
        <div ref={containerRef} className="relative inline-block max-h-[340px] select-none touch-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Source upload for cropping"
            onLoad={(e) => {
              const el = e.currentTarget;
              setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
            }}
            className="block max-h-[316px] w-auto max-w-full object-contain"
            draggable={false}
          />

          {naturalSize ? (
            <div
              role="slider"
              tabIndex={0}
              aria-label="Crop frame position. Use arrow keys to reposition."
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(cropRect.x * 100)}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleKeyMove}
              style={{
                left: `${cropRect.x * 100}%`,
                top: `${cropRect.y * 100}%`,
                width: `${cropRect.width * 100}%`,
                height: `${cropRect.height * 100}%`,
                boxShadow: '0 0 0 9999px rgba(5, 6, 8, 0.68)',
              }}
              className="absolute cursor-move border-2 border-cyan-400 shadow-[0_0_20px_-4px_rgba(6,182,212,0.5)] focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <span className="pointer-events-none absolute inset-x-0 top-1/3 border-t border-white/30" />
              <span className="pointer-events-none absolute inset-x-0 top-2/3 border-t border-white/30" />
              <span className="pointer-events-none absolute inset-y-0 left-1/3 border-l border-white/30" />
              <span className="pointer-events-none absolute inset-y-0 left-2/3 border-l border-white/30" />
            </div>
          ) : null}
        </div>
      </div>

      {/* Zoom + Live Output Thumbnail Bar */}
      <div className="gp-recessed flex flex-col gap-4 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3">
          <ZoomIn className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
          <label htmlFor="crop-zoom-range" className="shrink-0 text-xs font-medium text-zinc-400">
            Zoom
          </label>
          <input
            id="crop-zoom-range"
            type="range"
            min={0.35}
            max={1}
            step={0.01}
            value={zoomScale}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-indigo-500"
          />
          <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-zinc-200">
            {Math.round(zoomScale * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-3 border-t border-white/10 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <canvas
            ref={previewCanvasRef}
            aria-label="Live cropped output preview"
            className="h-16 w-auto rounded-lg border border-white/15 bg-white shadow-sm"
          />
          <div className="text-left">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Preview
            </p>
            <p className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
              {targetWidth} × {targetHeight} px
            </p>
            <p className="text-[10px] text-emerald-500">Zero distortion</p>
          </div>
        </div>
      </div>
    </div>
  );
}
