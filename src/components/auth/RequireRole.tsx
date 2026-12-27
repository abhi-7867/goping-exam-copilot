'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '@/types';
import { useAuth } from '@/components/providers/AuthProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import { USE_MOCKS } from '@/lib/api/config';

interface RequireRoleProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  pageTitle?: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  USER: 'User',
  STUDENT: 'Student',
  CYBER_CAFE_OP: 'Cyber-Cafe Operator',
  ADMIN: 'Administrator',
};

export function RequireRole({
  allowedRoles,
  children,
  pageTitle = 'this workspace',
}: RequireRoleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isInitialized, isAuthenticated, user, hasRole, loginAsMockRole } = useAuth();

  useEffect(() => {
    if (!isInitialized) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isInitialized, isAuthenticated, pathname, router]);

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="space-y-4 py-6" aria-busy="true" aria-label="Verifying session">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (!hasRole(allowedRoles)) {
    const requiredText = allowedRoles.map((r) => ROLE_LABELS[r]).join(' or ');
    const currentText = user ? ROLE_LABELS[user.role] : 'Guest';

    return (
      <div
        role="alert"
        className="gp-card mx-auto my-12 max-w-lg border-amber-500/35 p-6 text-center sm:p-8"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-zinc-100">
          Role Access Restricted
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
          Signed in as <strong className="text-slate-900 dark:text-zinc-100">{currentText}</strong>.
          Accessing {pageTitle} requires{' '}
          <strong className="text-slate-900 dark:text-zinc-100">{requiredText}</strong> privileges.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          {USE_MOCKS && allowedRoles[0] ? (
            <button
              type="button"
              onClick={() => loginAsMockRole(allowedRoles[0] as UserRole)}
              className="gp-btn-primary inline-flex min-h-[42px] items-center justify-center rounded-xl px-4 text-sm"
            >
              Switch Mock Role to {ROLE_LABELS[allowedRoles[0]]}
            </button>
          ) : null}
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 dark:border-white/15 dark:text-zinc-200"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
