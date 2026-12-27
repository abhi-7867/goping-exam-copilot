package in.goping.poller.model;

import in.goping.events.PortalHealthStatus;

import java.time.Instant;
import java.util.List;

/**
 * Matches the frontend {@code PortalStatusSnapshot} DTO contract exactly.
 */
public record PortalSnapshotDto(
        String portalId,
        String portalName,
        PortalHealthStatus status,
        int latencyMs,
        int sslDaysLeft,
        Instant lastCheckedAt,
        List<String> linkedExamIds,
        List<Integer> recentLatencies,
        String portalUrl,
        String category,
        String statusNote
) {
}
