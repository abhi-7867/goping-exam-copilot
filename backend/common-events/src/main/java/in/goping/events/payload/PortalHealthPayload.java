package in.goping.events.payload;

import com.fasterxml.jackson.annotation.JsonInclude;
import in.goping.events.PortalHealthStatus;

import java.time.Instant;
import java.util.List;

/**
 * Published on topic {@code portal.health.events} when a portal state transitions
 * (or on periodic snapshots) after hysteresis evaluation.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PortalHealthPayload(
        String portalId,
        String portalName,
        PortalHealthStatus status,
        PortalHealthStatus previousStatus,
        int latencyMs,
        int sslDaysLeft,
        Instant lastCheckedAt,
        List<String> linkedExamIds,
        List<Integer> recentLatencies,
        String statusNote
) {
}
