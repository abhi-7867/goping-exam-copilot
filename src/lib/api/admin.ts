import type { DlqMessage, PortalAdminConfig } from '@/types';
import { INITIAL_MOCK_ADMIN_PORTALS, INITIAL_MOCK_DLQ } from '@/lib/mocks/part2-data';
import { apiClient } from './client';
import { USE_MOCKS } from './config';

const mockDlqMemory: DlqMessage[] = INITIAL_MOCK_DLQ.map((m) => ({
  ...m,
  payload: { ...m.payload },
}));

const mockAdminPortalsMemory: PortalAdminConfig[] = INITIAL_MOCK_ADMIN_PORTALS.map((p) => ({
  ...p,
}));

export async function getDlqMessages(): Promise<DlqMessage[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 200));
    return mockDlqMemory.map((m) => ({ ...m, payload: { ...m.payload } }));
  }

  return apiClient.get<DlqMessage[]>('/api/v1/admin/dlq/exam-alerts');
}

export async function replayDlqMessage(messageId: string): Promise<DlqMessage> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 400));
    const idx = mockDlqMemory.findIndex((m) => m.messageId === messageId);
    if (idx === -1) {
      throw new Error(`DLQ message ${messageId} not found.`);
    }
    const existing = mockDlqMemory[idx];
    if (!existing) throw new Error(`DLQ message ${messageId} not found.`);
    const updated: DlqMessage = {
      ...existing,
      replayedAt: new Date().toISOString(),
      attemptCount: existing.attemptCount + 1,
    };
    mockDlqMemory[idx] = updated;
    return { ...updated, payload: { ...updated.payload } };
  }

  return apiClient.post<DlqMessage>(
    `/api/v1/admin/dlq/exam-alerts/${encodeURIComponent(messageId)}/replay`,
  );
}

export async function getPortalAdminConfigs(): Promise<PortalAdminConfig[]> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 180));
    return mockAdminPortalsMemory.map((p) => ({ ...p }));
  }

  return apiClient.get<PortalAdminConfig[]>('/api/v1/admin/portals');
}

export async function updatePortalMonitoringFlag(
  portalId: string,
  monitoringEnabled: boolean,
  maintenanceNote?: string,
): Promise<PortalAdminConfig> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 300));
    const idx = mockAdminPortalsMemory.findIndex((p) => p.portalId === portalId);
    if (idx === -1) {
      throw new Error(`Portal ${portalId} not found.`);
    }
    const existing = mockAdminPortalsMemory[idx];
    if (!existing) throw new Error(`Portal ${portalId} not found.`);
    const updated: PortalAdminConfig = {
      ...existing,
      monitoringEnabled,
      maintenanceNote: maintenanceNote ?? existing.maintenanceNote,
      updatedAt: new Date().toISOString(),
    };
    mockAdminPortalsMemory[idx] = updated;
    return { ...updated };
  }

  return apiClient.patch<PortalAdminConfig>(
    `/api/v1/admin/portals/${encodeURIComponent(portalId)}/monitoring`,
    { monitoringEnabled, maintenanceNote },
  );
}
