package in.goping.events.payload;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/**
 * Published on topic {@code exam.alert.dispatch} for outbound notification fan-out.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ExamAlertDispatchPayload(
        String alertId,
        String examId,
        String portalId,
        String userId,
        String channel,
        String templateCode,
        Map<String, String> variables,
        Instant requestedAt
) {
}
