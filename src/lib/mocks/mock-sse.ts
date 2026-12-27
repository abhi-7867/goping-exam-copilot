import type { PortalHealthEvent, PortalHealthEventType, PortalStatus, PortalStatusSnapshot } from '@/types';

const MAX_LATENCY_POINTS = 60;

/**
 * Generates realistic Kafka/SSE PortalHealthEvent updates locally when
 * NEXT_PUBLIC_USE_MOCKS=true so live dashboards, sparklines, and status badges
 * can be exercised without a running Spring Cloud Gateway.
 */
export function startMockPortalStream(
  initialSnapshots: PortalStatusSnapshot[],
  onEvent: (event: PortalHealthEvent) => void,
  intervalMs = 3500,
): () => void {
  const state = new Map<string, PortalStatusSnapshot>(
    initialSnapshots.map((p) => [
      p.portalId,
      { ...p, recentLatencies: [...p.recentLatencies], linkedExamIds: [...p.linkedExamIds] },
    ]),
  );

  const portalIds = Array.from(state.keys());
  let tick = 0;

  const timer = window.setInterval(() => {
    if (portalIds.length === 0) return;

    const portalId = portalIds[tick % portalIds.length];
    tick += 1;
    if (!portalId) return;

    const current = state.get(portalId);
    if (!current) return;

    let nextStatus: PortalStatus = current.status;
    let nextLatency = current.latencyMs;
    let eventType: PortalHealthEventType = 'PORTAL_HEARTBEAT';
    let statusNote = current.statusNote;

    // Gentle realistic state machine transitions on occasional ticks
    if (current.status === 'DOWN' && tick % 11 === 0) {
      nextStatus = 'RECOVERED';
      nextLatency = 680 + Math.round(Math.random() * 240);
      eventType = 'PORTAL_RECOVERED';
      statusNote = 'Probe succeeded again after outage; monitoring stability.';
    } else if (current.status === 'DEGRADED' && tick % 14 === 0) {
      nextStatus = 'UP';
      nextLatency = 310 + Math.round(Math.random() * 140);
      eventType = 'PORTAL_STATUS_CHANGED';
      statusNote = 'Latency returned below degraded threshold.';
    } else if (current.status === 'RECOVERED' && tick % 9 === 0) {
      nextStatus = 'UP';
      nextLatency = 260 + Math.round(Math.random() * 100);
      eventType = 'PORTAL_STATUS_CHANGED';
      statusNote = 'Stable across consecutive probes.';
    } else if (current.status === 'UP' && tick % 19 === 0) {
      nextStatus = 'DEGRADED';
      nextLatency = 1180 + Math.round(Math.random() * 480);
      eventType = 'PORTAL_STATUS_CHANGED';
      statusNote = 'Elevated response time detected on simulated evening load.';
    } else {
      // Standard heartbeat jitter
      if (current.status === 'DOWN') {
        nextLatency = 0;
      } else if (current.status === 'DEGRADED') {
        nextLatency = Math.max(950, Math.round(current.latencyMs + (Math.random() - 0.45) * 280));
      } else {
        const base = current.status === 'RECOVERED' ? 380 : Math.max(180, current.latencyMs);
        nextLatency = Math.min(820, Math.max(140, Math.round(base + (Math.random() - 0.5) * 90)));
      }
    }

    const updated: PortalStatusSnapshot = {
      ...current,
      status: nextStatus,
      latencyMs: nextLatency,
      lastCheckedAt: new Date().toISOString(),
      statusNote,
      recentLatencies: [...current.recentLatencies, nextLatency].slice(-MAX_LATENCY_POINTS),
    };

    state.set(portalId, updated);

    const event: PortalHealthEvent = {
      eventId: `mock-evt-${Date.now()}-${tick}`,
      eventType,
      occurredAt: updated.lastCheckedAt,
      payload: updated,
    };

    onEvent(event);
  }, intervalMs);

  return () => {
    window.clearInterval(timer);
  };
}
