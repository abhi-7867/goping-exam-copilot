package in.goping.poller.model;

import java.time.Instant;

public record ProbeResult(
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
