'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BookOpenCheck,
  FileCheck2,
  Search,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import { getMockExamSummaries, getMockPortals } from '@/lib/mocks/data';
import { cn } from '@/lib/utils';

interface CommandItem {
  id: string;
  group: 'Pages' | 'Portals' | 'Exams';
  label: string;
  subtitle?: string;
  href: string;
  icon: typeof Activity;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const allItems = useMemo<CommandItem[]>(() => {
    const pages: CommandItem[] = [
      { id: 'nav-portals', group: 'Pages', label: 'Portal Health Dashboard', subtitle: 'Live telemetry & SSE stream', href: '/', icon: Activity },
      { id: 'nav-exams', group: 'Pages', label: 'Active Sarkari Exams', subtitle: 'Eligibility, relaxation & deadlines', href: '/exams', icon: BookOpenCheck },
      { id: 'nav-eligibility', group: 'Pages', label: 'Smart Eligibility Matcher', subtitle: 'Match DOB, category & degree', href: '/eligibility', icon: Sparkles },
      { id: 'nav-validator', group: 'Pages', label: 'Document Validator Studio', subtitle: 'Auto-crop, DPI & KB fixer', href: '/tools/document-validator', icon: FileCheck2 },
      { id: 'nav-profile', group: 'Pages', label: 'Profile & Alert Channels', subtitle: 'Web Push, Email & Telegram', href: '/profile', icon: UserCircle2 },
    ];

    const portals: CommandItem[] = getMockPortals().map((p) => ({
      id: `portal-${p.portalId}`,
      group: 'Portals',
      label: p.portalName,
      subtitle: `${p.status} • ${p.latencyMs > 0 ? `${p.latencyMs} ms` : 'Timeout'} • SSL ${p.sslDaysLeft}d`,
      href: `/portals?highlight=${encodeURIComponent(p.portalId)}`,
      icon: Activity,
    }));

    const exams: CommandItem[] = getMockExamSummaries().map((e) => ({
      id: `exam-${e.id}`,
      group: 'Exams',
      label: e.title,
      subtitle: e.correctionOpen ? 'Correction Window Open' : e.organization,
      href: `/exams/${e.slug}`,
      icon: BookOpenCheck,
    }));

    return [...pages, ...portals, ...exams];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle ?? '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        router.push(filtered[activeIndex].href);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose, router]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search command palette"
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl dark:bg-[#111217]"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to portals, exams, eligibility, or validator..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-zinc-500 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick search"
                className="rounded-md p-1 text-zinc-500 hover:bg-slate-100 hover:text-zinc-800 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-zinc-500">
                  No matches found for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {filtered.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === activeIndex;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => {
                            router.push(item.href);
                            onClose();
                          }}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition',
                            active
                              ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-500/15 dark:text-zinc-100'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-zinc-300 dark:hover:bg-white/5',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                                active
                                  ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                                  : 'border-slate-200 bg-slate-100 text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400',
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{item.label}</p>
                              {item.subtitle ? (
                                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {item.subtitle}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                              {item.group}
                            </span>
                            {active ? (
                              <ArrowRight className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" aria-hidden="true" />
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 text-[11px] text-zinc-500 dark:border-white/10">
              <span>Use ↑ ↓ to navigate • Enter to open</span>
              <span className="font-mono">ESC to close</span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
