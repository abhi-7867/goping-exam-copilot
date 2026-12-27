import type { Metadata } from 'next';
import { RequireRole } from '@/components/auth/RequireRole';
import { OperatorWorkspaceClient } from '@/components/operator/OperatorWorkspaceClient';
import { getExams } from '@/lib/api/exams';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cyber-Cafe Operator Batch Workspace',
  robots: { index: false, follow: false },
};

export default async function OperatorWorkspacePage() {
  const exams = await getExams();

  return (
    <RequireRole allowedRoles={['CYBER_CAFE_OP']} pageTitle="the Cyber-Cafe Operator Workspace">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Cyber-Cafe Operator Workspace
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Batch process multiple candidate photo, signature, and certificate fix jobs cleanly in a
            single temporary session.
          </p>
        </div>

        <OperatorWorkspaceClient exams={exams} />
      </div>
    </RequireRole>
  );
}
