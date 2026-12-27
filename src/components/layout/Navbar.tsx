'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Activity,
  BookOpenCheck,
  Briefcase,
  FileCheck2,
  LogIn,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import type { UserRole } from '@/types';
import { useAuth } from '@/components/providers/AuthProvider';
import { useTheme } from '@/components/providers/ThemeProvider';
import { GoPingLogo } from '@/components/ui/OrgEmblem';
import { cn } from '@/lib/utils';
import { CommandPalette } from './CommandPalette';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Activity;
  match: (pathname: string) => boolean;
  roles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/portals',
    label: 'Portals',
    icon: Activity,
    match: (pathname) => pathname === '/' || pathname.startsWith('/portals'),
  },
  {
    href: '/exams',
    label: 'Exams',
    icon: BookOpenCheck,
    match: (pathname) => pathname.startsWith('/exams'),
  },
  {
    href: '/eligibility',
    label: 'Eligibility',
    icon: Sparkles,
    match: (pathname) => pathname.startsWith('/eligibility'),
  },
  {
    href: '/tools/document-validator',
    label: 'Validator',
    icon: FileCheck2,
    match: (pathname) => pathname.startsWith('/tools/document-validator'),
  },
  {
    href: '/operator/workspace',
    label: 'Operator',
    icon: Briefcase,
    match: (pathname) => pathname.startsWith('/operator'),
    roles: ['CYBER_CAFE_OP'],
  },
  {
    href: '/admin',
    label: 'Admin',
    icon: ShieldCheck,
    match: (pathname) => pathname.startsWith('/admin'),
    roles: ['ADMIN'],
  },
];

export function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, user, logout, hasRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Global Cmd+K / Ctrl+K shortcut for quick search palette
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (event.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || hasRole(item.roles),
  );

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/75">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand Mark */}
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5 rounded-xl py-1 pr-2 focus-visible:outline-none"
            aria-label="GoPing home — Exam Co-Pilot"
          >
            <GoPingLogo className="transition-transform duration-200 group-hover:scale-105" />
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                Go<span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">Ping</span>
              </span>
              <span className="mt-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Exam Co-Pilot
              </span>
            </span>
          </Link>

          {/* Desktop Sliding Pill Navigation */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/70 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] lg:flex"
          >
            {visibleNavItems.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-100',
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-slate-300/60 bg-white shadow-sm dark:border-white/15 dark:bg-white/[0.11] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Cmd+K, Theme Toggle, Profile / Auth */}
          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick search (Command K)"
              className="inline-flex h-9 items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-100/70 px-3 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Search</span>
              <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 dark:border-white/15 dark:bg-[#09090B] dark:text-zinc-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100/70 text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/profile"
                  aria-current={pathname.startsWith('/profile') ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition',
                    pathname.startsWith('/profile')
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 dark:border-white/10 dark:bg-[#111217] dark:text-zinc-200 dark:hover:border-white/20',
                  )}
                >
                  <UserCircle2 className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{user?.name ?? 'Profile'}</span>
                  <span className="rounded-full bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                    {user?.role === 'CYBER_CAFE_OP' ? 'CAFE' : user?.role}
                  </span>
                </Link>
                <Link
                  href="/settings"
                  aria-label="Account settings"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
                >
                  Settings
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-100"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="gp-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}
          </div>

          {/* Mobile Action Group */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search portals and exams"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              ref={toggleBtnRef}
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div
            id="mobile-nav-drawer"
            className="border-t border-slate-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#0D0E12]/95 lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {visibleNavItems.map((item) => {
                const active = item.match(pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition',
                      active
                        ? 'border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/5',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="mt-2 border-t border-slate-200 pt-3 dark:border-white/10">
                {isAuthenticated ? (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100"
                    >
                      <span className="inline-flex items-center gap-2">
                        <UserCircle2 className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                        {user?.name ?? 'My Profile'}
                      </span>
                      <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                        {user?.role}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void logout();
                      }}
                      className="min-h-[42px] w-full rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
                    >
                      Register
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="gp-btn-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>Sign in</span>
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
