import type { Metadata } from 'next';
import { AdminPanelClient } from '@/components/admin/AdminPanelClient';
import { RequireRole } from '@/components/auth/RequireRole';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Monitoring & DLQ Panel',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <RequireRole allowedRoles={['ADMIN']} pageTitle="the Admin Monitoring & DLQ Panel">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Admin Monitoring &amp; DLQ Panel
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Manage failed Kafka alert deliveries in <code className="font-mono">exam.alert.dlq</code>{' '}
            and toggle portal probe scheduling during scheduled maintenance windows.
          </p>
        </div>

        <AdminPanelClient />
      </div>
    </RequireRole>
  );
}
