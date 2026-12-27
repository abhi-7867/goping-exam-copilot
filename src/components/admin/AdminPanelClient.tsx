'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  RotateCcw,
  ServerCog,
  X,
} from 'lucide-react';
import type { DlqMessage, PortalAdminConfig } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  getDlqMessages,
  getPortalAdminConfigs,
  replayDlqMessage,
  updatePortalMonitoringFlag,
} from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { cn, formatIndianDate } from '@/lib/utils';

export function AdminPanelClient() {
  const [dlqMessages, setDlqMessages] = useState<DlqMessage[]>([]);
  const [portals, setPortals] = useState<PortalAdminConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewMsg, setPreviewMsg] = useState<DlqMessage | null>(null);
  const [confirmReplayMsg, setConfirmReplayMsg] = useState<DlqMessage | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [togglingPortalId, setTogglingPortalId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dlq, portalConfigs] = await Promise.all([
        getDlqMessages(),
        getPortalAdminConfigs(),
      ]);
      setDlqMessages(dlq);
      setPortals(portalConfigs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin monitoring data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  // Escape-to-close for payload preview & replay confirmation modals
  useEffect(() => {
    if (!previewMsg && !confirmReplayMsg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewMsg(null);
        setConfirmReplayMsg(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [previewMsg, confirmReplayMsg]);

  const handleConfirmReplay = async () => {
    if (!confirmReplayMsg) return;
    const targetId = confirmReplayMsg.messageId;
    setConfirmReplayMsg(null);
    setReplayingId(targetId);
    setError(null);
    setNotice(null);

    try {
      const updated = await replayDlqMessage(targetId);
      setDlqMessages((prev) =>
        prev.map((m) => (m.messageId === targetId ? updated : m)),
      );
      setNotice(`Message ${targetId} replayed back to exam.alert topic.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to replay ${targetId}.`);
    } finally {
      setReplayingId(null);
    }
  };

  const handleTogglePortal = async (portal: PortalAdminConfig) => {
    const nextEnabled = !portal.monitoringEnabled;
    const previous = portals;
    setError(null);
    setNotice(null);
    setTogglingPortalId(portal.portalId);

    // Optimistic toggle
    setPortals((prev) =>
      prev.map((p) =>
        p.portalId === portal.portalId
          ? { ...p, monitoringEnabled: nextEnabled, updatedAt: new Date().toISOString() }
          : p,
      ),
    );

    try {
      const updated = await updatePortalMonitoringFlag(
        portal.portalId,
        nextEnabled,
        nextEnabled ? undefined : 'Paused for scheduled maintenance',
      );
      setPortals((prev) => prev.map((p) => (p.portalId === updated.portalId ? updated : p)));
      setNotice(
        `${portal.portalName} monitoring ${nextEnabled ? 'enabled' : 'paused for maintenance'}.`,
      );
    } catch (err) {
      // Roll back on failure
      setPortals(previous);
      setError(
        err instanceof ApiError
          ? `Failed to update ${portal.portalName} (reverted): ${err.message}`
          : 'Could not update portal monitoring flag. Change reverted.',
      );
    } finally {
      setTogglingPortalId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Dead-Letter Queue Section */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <span>Dead-Letter Queue — exam.alert.dlq</span>
            </h2>
            <p className="text-xs text-slate-600">
              Inspect failed notification deliveries and safely replay after resolving upstream errors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 font-bold">Message ID</th>
                <th className="px-4 py-3 font-bold">Error Reason</th>
                <th className="px-4 py-3 font-bold">Attempts</th>
                <th className="px-4 py-3 font-bold">Failed At</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-xs">
              {dlqMessages.map((msg) => (
                <tr key={msg.messageId} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                    {msg.messageId}
                    <span className="block text-[10px] font-normal text-slate-500">
                      p{msg.partition}:off {msg.offset}
                    </span>
                  </td>
                  <td className="max-w-md px-4 py-3 text-slate-700">
                    <p className="line-clamp-2 font-medium">{msg.errorReason}</p>
                    {msg.replayedAt ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Replayed {formatIndianDate(msg.replayedAt, true)}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-bold tabular-nums text-slate-800">
                    {msg.attemptCount}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600">
                    {formatIndianDate(msg.failedAt, true)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewMsg(msg)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Payload</span>
                      </button>
                      <button
                        type="button"
                        disabled={replayingId === msg.messageId}
                        onClick={() => setConfirmReplayMsg(msg)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-brand-800 px-2.5 font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{replayingId === msg.messageId ? 'Replaying...' : 'Replay'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Portal Maintenance Control Toggles */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ServerCog className="h-5 w-5 text-brand-700" aria-hidden="true" />
            <span>Portal Monitoring Maintenance Controls</span>
          </h2>
          <p className="text-xs text-slate-600">
            Disable probe scheduling for portals undergoing planned government downtime or maintenance.
          </p>
        </div>

        <ul className="divide-y divide-slate-200">
          {portals.map((portal) => {
            const busy = togglingPortalId === portal.portalId;
            return (
              <li
                key={portal.portalId}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{portal.portalName}</span>
                    <StatusBadge status={portal.status} compact />
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    ID: {portal.portalId} • Updated {formatIndianDate(portal.updatedAt, true)}
                  </p>
                  {portal.maintenanceNote ? (
                    <p className="text-xs font-medium text-amber-800">{portal.maintenanceNote}</p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={cn(
                      'text-xs font-bold',
                      portal.monitoringEnabled ? 'text-emerald-800' : 'text-slate-500',
                    )}
                  >
                    {portal.monitoringEnabled ? 'Monitoring ON' : 'Paused'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={portal.monitoringEnabled}
                    aria-label={`Toggle monitoring for ${portal.portalName}`}
                    disabled={busy}
                    onClick={() => void handleTogglePortal(portal)}
                    className={cn(
                      'relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60',
                      portal.monitoringEnabled ? 'bg-emerald-600' : 'bg-slate-300',
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-150',
                        portal.monitoringEnabled ? 'translate-x-5' : 'translate-x-0',
                      )}
                    />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Payload Preview Modal */}
      {previewMsg ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payload-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 id="payload-modal-title" className="text-base font-bold text-slate-900">
                  DLQ Payload — {previewMsg.messageId}
                </h3>
                <p className="font-mono text-[11px] text-slate-500">
                  {previewMsg.topic} • Key: {previewMsg.key ?? 'none'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMsg(null)}
                aria-label="Close payload modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-950">
                <strong>Error:</strong> {previewMsg.errorReason}
              </p>
              <pre className="max-h-72 overflow-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {JSON.stringify(previewMsg.payload, null, 2)}
              </pre>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setPreviewMsg(null)}
                className="min-h-[38px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewMsg;
                  setPreviewMsg(null);
                  setConfirmReplayMsg(target);
                }}
                className="min-h-[38px] rounded-lg bg-brand-800 px-4 text-xs font-semibold text-white hover:bg-brand-900"
              >
                Replay Message
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Replay Confirmation Modal */}
      {confirmReplayMsg ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="replay-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 id="replay-modal-title" className="text-lg font-bold text-slate-900">
              Confirm DLQ Replay
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Replay message <code className="font-mono font-bold text-slate-900">{confirmReplayMsg.messageId}</code>{' '}
              from <code className="font-mono">exam.alert.dlq</code> back to the active alert consumer?
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReplayMsg(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReplay()}
                className="min-h-[40px] rounded-lg bg-brand-800 px-4 text-xs font-bold text-white hover:bg-brand-900"
              >
                Yes, Replay Now
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
