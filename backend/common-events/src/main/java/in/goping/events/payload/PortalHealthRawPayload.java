package in.goping.events.payload;

import java.time.Instant;

/**
 * Published on topic {@code portal.health.raw} for raw probe telemetry streaming.
 */
public record PortalHealthRawPayload(
        String portalId,
        String targetUrl,
        boolean reachable,
        Integer httpStatus,
        int latencyMs,
        int sslDaysLeft,
        String errorCode,
        Instant checkedAt
) {
}
