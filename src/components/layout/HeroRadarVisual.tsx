'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface HeroRadarVisualProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Lightweight, 60fps pure SVG + Framer Motion glassmorphic radar pulse visual.
 * Used strictly as a refined accent in the dashboard hero header and empty upload canvas.
 */
export function HeroRadarVisual({ className, size = 'md' }: HeroRadarVisualProps) {
  const dim =
    size === 'sm' ? 'h-24 w-24' : size === 'lg' ? 'h-40 w-40' : 'h-28 w-28 sm:h-32 sm:w-32';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex shrink-0 items-center justify-center select-none',
        dim,
        className,
      )}
    >
      {/* Ambient radial glow */}
      <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.32)_0%,rgba(6,182,212,0.12)_45%,transparent_72%)] blur-md" />

      {/* Outer glass ring */}
      <svg viewBox="0 0 160 160" className="relative h-full w-full overflow-visible">
        <defs>
          <linearGradient id="gp-radar-sweep" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.65" />
            <stop offset="65%" stopColor="#06B6D4" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gp-glass-rim" x1="0" y1="0" x2="160" y2="160" gradientUnits="userSpaceOnUse">
            <stop stopColor="rgba(255,255,255,0.28)" />
            <stop offset="0.5" stopColor="rgba(99,102,241,0.22)" />
            <stop offset="1" stopColor="rgba(255,255,255,0.05)" />
          </linearGradient>
        </defs>

        {/* Concentric frosted rings */}
        <circle cx="80" cy="80" r="68" fill="rgba(17,18,23,0.45)" stroke="url(#gp-glass-rim)" strokeWidth="1" />
        <circle cx="80" cy="80" r="50" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="80" cy="80" r="32" fill="none" stroke="rgba(99,102,241,0.32)" strokeWidth="1" />

        {/* Crosshair */}
        <line x1="80" y1="12" x2="80" y2="148" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="12" y1="80" x2="148" y2="80" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

        {/* Rotating sweep cone */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          style={{ originX: '80px', originY: '80px' }}
        >
          <path d="M80 80 L80 12 A68 68 0 0 1 139 46 Z" fill="url(#gp-radar-sweep)" />
          <line x1="80" y1="80" x2="80" y2="12" stroke="#06B6D4" strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" />
        </motion.g>

        {/* Expanding pulse wave */}
        <motion.circle
          cx="80"
          cy="80"
          r="14"
          fill="none"
          stroke="#6366F1"
          strokeWidth="1.5"
          initial={{ r: 14, opacity: 0.7 }}
          animate={{ r: 66, opacity: 0 }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeOut' }}
        />

        {/* Telemetry node dots */}
        <motion.circle
          cx="112"
          cy="48"
          r="3.2"
          fill="#10B981"
          animate={{ opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="52"
          cy="60"
          r="2.6"
          fill="#F59E0B"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.8, repeat: Infinity, delay: 0.6, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="104"
          cy="112"
          r="2.4"
          fill="#06B6D4"
          animate={{ opacity: [0.35, 1, 0.35] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: 1.1, ease: 'easeInOut' }}
        />

        {/* Glowing center core */}
        <circle cx="80" cy="80" r="7" fill="#6366F1" fillOpacity="0.35" />
        <circle cx="80" cy="80" r="3.5" fill="#10B981" />
      </svg>
    </div>
  );
}
