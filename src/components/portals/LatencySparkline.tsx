'use client';

import { useId, useMemo, useState } from 'react';
import type { PortalStatus } from '@/types';
import { cn } from '@/lib/utils';

interface LatencySparklineProps {
  data: number[];
  status: PortalStatus;
  portalName: string;
  className?: string;
}

const SVG_WIDTH = 300;
const SVG_HEIGHT = 64;
const PAD_X = 4;
const PAD_Y = 8;
const SLOW_THRESHOLD_MS = 1000;

const STROKE_COLORS: Record<PortalStatus, string> = {
  UP: '#10B981',
  DEGRADED: '#F59E0B',
  DOWN: '#F43F5E',
  RECOVERED: '#06B6D4',
};

export function LatencySparkline({
  data,
  status,
  portalName,
  className,
}: LatencySparklineProps) {
  const gradId = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => data.slice(-60), [data]);
  const validValues = useMemo(() => series.filter((v) => v > 0), [series]);
  const timeoutCount = series.length - validValues.length;

  const minMs = validValues.length > 0 ? Math.min(...validValues) : 0;
  const maxRaw = validValues.length > 0 ? Math.max(...validValues) : SLOW_THRESHOLD_MS;
  const avgMs =
    validValues.length > 0
      ? Math.round(validValues.reduce((sum, v) => sum + v, 0) / validValues.length)
      : 0;

  const yMax = Math.max(SLOW_THRESHOLD_MS * 1.18, maxRaw * 1.14);
  const usableW = SVG_WIDTH - PAD_X * 2;
  const usableH = SVG_HEIGHT - PAD_Y * 2;

  const toX = (idx: number): number => {
    if (series.length <= 1) return PAD_X + usableW;
    return PAD_X + (idx / (series.length - 1)) * usableW;
  };

  const toY = (value: number): number => {
    const clamped = Math.max(0, Math.min(value, yMax));
    return PAD_Y + usableH - (clamped / yMax) * usableH;
  };

  const segments: Array<Array<{ x: number; y: number }>> = [];
  let currentSeg: Array<{ x: number; y: number }> = [];
  const timeoutXs: number[] = [];

  series.forEach((value, idx) => {
    const x = toX(idx);
    if (value <= 0) {
      timeoutXs.push(x);
      if (currentSeg.length > 0) {
        segments.push(currentSeg);
        currentSeg = [];
      }
      return;
    }
    currentSeg.push({ x, y: toY(value) });
  });
  if (currentSeg.length > 0) {
    segments.push(currentSeg);
  }

  const lastValue = series.length > 0 ? (series[series.length - 1] ?? 0) : 0;
  const lastX = series.length > 0 ? toX(series.length - 1) : PAD_X;
  const lastY = lastValue > 0 ? toY(lastValue) : SVG_HEIGHT - PAD_Y;
  const thresholdY = toY(SLOW_THRESHOLD_MS);
  const stroke = STROKE_COLORS[status];

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (series.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (series.length - 1));
    setHoverIdx(idx);
  };

  const hoveredValue = hoverIdx !== null ? (series[hoverIdx] ?? 0) : null;
  const hoveredX = hoverIdx !== null ? toX(hoverIdx) : 0;
  const hoveredY = hoveredValue && hoveredValue > 0 ? toY(hoveredValue) : SVG_HEIGHT - PAD_Y;
  const hoveredMinutesAgo =
    hoverIdx !== null ? Math.max(0, series.length - 1 - hoverIdx) : 0;

  const summary =
    validValues.length > 0
      ? `${portalName} last ${series.length} probes: min ${minMs} ms, avg ${avgMs} ms, max ${maxRaw} ms${timeoutCount > 0 ? `, ${timeoutCount} timeouts` : ''}.`
      : `${portalName} last ${series.length} probes: all timed out.`;

  return (
    <div className={cn('gp-recessed relative rounded-xl p-3', className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-zinc-500 dark:text-zinc-400">
          Last {series.length} probes
        </span>
        <span className="flex items-center gap-2 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          <span>
            avg <strong className="text-slate-900 dark:text-zinc-200">{avgMs > 0 ? `${avgMs}ms` : '—'}</strong>
          </span>
          <span className="opacity-40" aria-hidden="true">
            •
          </span>
          <span>
            peak <strong className="text-slate-900 dark:text-zinc-200">{validValues.length > 0 ? `${maxRaw}ms` : '—'}</strong>
          </span>
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="h-16 w-full cursor-crosshair overflow-visible"
          role="img"
          aria-label={summary}
          preserveAspectRatio="none"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <title>{summary}</title>
          <defs>
            <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.34" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle baseline */}
          <line
            x1={PAD_X}
            y1={SVG_HEIGHT - PAD_Y}
            x2={SVG_WIDTH - PAD_X}
            y2={SVG_HEIGHT - PAD_Y}
            stroke="rgba(148,163,184,0.2)"
            strokeWidth="1"
          />

          {/* 1s slow threshold dashed line */}
          <line
            x1={PAD_X}
            y1={thresholdY}
            x2={SVG_WIDTH - PAD_X}
            y2={thresholdY}
            stroke="#F59E0B"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Timeout bars */}
          {timeoutXs.map((tx, idx) => (
            <line
              key={`${tx}-${idx}`}
              x1={tx}
              y1={PAD_Y + 2}
              x2={tx}
              y2={SVG_HEIGHT - PAD_Y}
              stroke="#F43F5E"
              strokeWidth="2.4"
              opacity="0.6"
            />
          ))}

          {/* Area + glowing line segments */}
          {segments.map((seg, idx) => {
            const linePoints = seg.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const first = seg[0];
            const last = seg[seg.length - 1];
            if (!first || !last) return null;

            const areaPath =
              seg.length > 1
                ? `M ${first.x.toFixed(1)} ${(SVG_HEIGHT - PAD_Y).toFixed(1)} L ${seg
                    .map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' L ')} L ${last.x.toFixed(1)} ${(SVG_HEIGHT - PAD_Y).toFixed(1)} Z`
                : null;

            return (
              <g key={idx}>
                {areaPath ? <path d={areaPath} fill={`url(#area-${gradId})`} /> : null}
                {seg.length > 1 ? (
                  <>
                    <polyline
                      points={linePoints}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity="0.28"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={linePoints}
                      fill="none"
                      stroke={stroke}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : (
                  <circle cx={first.x} cy={first.y} r="2.2" fill={stroke} />
                )}
              </g>
            );
          })}

          {/* Hover vertical guide & point */}
          {hoverIdx !== null ? (
            <g>
              <line
                x1={hoveredX}
                y1={PAD_Y - 2}
                x2={hoveredX}
                y2={SVG_HEIGHT - PAD_Y}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={hoveredX}
                cy={hoveredY}
                r="4"
                fill={hoveredValue && hoveredValue > 0 ? stroke : '#F43F5E'}
                stroke="#09090B"
                strokeWidth="2"
              />
            </g>
          ) : (
            <circle
              cx={lastX}
              cy={lastY}
              r="3.5"
              fill={lastValue > 0 ? stroke : '#F43F5E'}
              stroke="#09090B"
              strokeWidth="1.5"
            />
          )}
        </svg>

        {/* Interactive Hover Tooltip */}
        {hoverIdx !== null && hoveredValue !== null ? (
          <div
            style={{
              left: `${Math.min(82, Math.max(18, (hoveredX / SVG_WIDTH) * 100))}%`,
            }}
            className="pointer-events-none absolute -top-9 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-[#09090B]/95 px-2.5 py-1 font-mono text-[10px] font-semibold text-zinc-100 shadow-xl backdrop-blur"
          >
            <span className={hoveredValue > 0 ? 'text-white' : 'text-rose-400'}>
              {hoveredValue > 0 ? `${hoveredValue} ms` : 'Timeout'}
            </span>
            <span className="ml-1.5 text-zinc-400">
              {hoveredMinutesAgo === 0 ? 'now' : `-${hoveredMinutesAgo}m`}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-zinc-500">
        <span>-60m</span>
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-amber-500/80">
            <span className="inline-block h-px w-3 border-t border-dashed border-amber-500/70" aria-hidden="true" />
            1s slow
          </span>
          {timeoutCount > 0 ? (
            <span className="font-semibold text-rose-500">
              {timeoutCount} timeout{timeoutCount === 1 ? '' : 's'}
            </span>
          ) : null}
        </span>
        <span>now</span>
      </div>
    </div>
  );
}
