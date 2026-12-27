import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AgeRelaxationEntry, EligibilityConfig, PortalStatus } from '@/types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatLatency(latencyMs: number, status?: PortalStatus): string {
  if (status === 'DOWN' || latencyMs <= 0) {
    return 'Timeout';
  }
  if (latencyMs >= 1000) {
    return `${(latencyMs / 1000).toFixed(2)}s`;
  }
  return `${Math.round(latencyMs)} ms`;
}

export function formatRelativeTime(isoString: string, nowMs: number = Date.now()): string {
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return 'Unknown';

  const diffSec = Math.max(0, Math.floor((nowMs - target) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatIndianDate(isoString: string, includeTime = false): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'TBA';

  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
    ...(includeTime
      ? {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }
      : {}),
  };

  return `${new Intl.DateTimeFormat('en-IN', options).format(date)}${includeTime ? ' IST' : ''}`;
}

export interface CountdownParts {
  isClosed: boolean;
  isUrgent: boolean; // <= 72 hours
  days: number;
  hours: number;
  minutes: number;
  label: string;
}

export function getCountdownParts(deadlineIso: string, nowMs: number = Date.now()): CountdownParts {
  const deadlineMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadlineMs)) {
    return { isClosed: false, isUrgent: false, days: 0, hours: 0, minutes: 0, label: 'Date TBA' };
  }

  const diffMs = deadlineMs - nowMs;
  if (diffMs <= 0) {
    return { isClosed: true, isUrgent: false, days: 0, hours: 0, minutes: 0, label: 'Closed' };
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const isUrgent = diffMs <= 72 * 60 * 60 * 1000;

  let label: string;
  if (days >= 1) {
    label = `${days}d ${hours}h left`;
  } else if (hours >= 1) {
    label = `${hours}h ${minutes}m left`;
  } else {
    label = `${Math.max(1, minutes)}m left`;
  }

  return { isClosed: false, isUrgent, days, hours, minutes, label };
}

const RELAXATION_LABELS: Record<string, string> = {
  UR: 'Unreserved (General)',
  EWS: 'Economically Weaker Section (EWS)',
  OBC: 'OBC (Non-Creamy Layer)',
  OBC_NCL: 'OBC (Non-Creamy Layer)',
  SC: 'Scheduled Caste (SC)',
  ST: 'Scheduled Tribe (ST)',
  PWBD: 'PwBD (General)',
  PWBD_UR: 'PwBD (Unreserved)',
  PWBD_OBC: 'PwBD (OBC-NCL)',
  PWBD_SC_ST: 'PwBD (SC / ST)',
  EX_SERVICEMEN: 'Ex-Servicemen (ESM)',
  STATE_GOVT_EMP: 'State Govt. Employees',
  WOMEN: 'Female Candidates',
};

export function normalizeRelaxationEntries(
  relaxation: EligibilityConfig['relaxation'],
): AgeRelaxationEntry[] {
  if (Array.isArray(relaxation)) {
    return relaxation;
  }

  return Object.entries(relaxation).map(([category, years]) => ({
    category,
    years,
    note: undefined,
  }));
}

export function formatCategoryLabel(category: string): string {
  return RELAXATION_LABELS[category] ?? category.replaceAll('_', ' ');
}

export function formatCurrencyInr(amount: number): string {
  if (amount <= 0) return 'Exempted (₹0)';
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`;
}

export function formatNumberIn(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

export function sanitizeRedirectPath(rawPath: string | null | undefined): string {
  if (!rawPath || !rawPath.startsWith('/') || rawPath.startsWith('//')) {
    return '/';
  }
  return rawPath;
}
