package in.goping.poller.model;

import in.goping.events.PortalHealthStatus;

import java.time.Instant;
import java.util.List;

public record PortalTarget(
        String portalId,
        String portalName,
        String targetUrl,
        String category,
        List<String> linkedExamIds,
        boolean monitoringEnabled,
        PortalHealthStatus currentStatus,
        int lastLatencyMs,
        int sslDaysLeft,
        Instant lastCheckedAt
) {
}
