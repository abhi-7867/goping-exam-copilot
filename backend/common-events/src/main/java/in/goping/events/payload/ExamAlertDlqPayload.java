package in.goping.events.payload;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/**
 * Dead-letter payload published on topic {@code exam.alert.dlq} after retry exhaustion.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ExamAlertDlqPayload(
        String originalEventId,
        String originalTopic,
        String errorReason,
        int attemptCount,
        Instant failedAt,
        Map<String, Object> originalPayload
) {
}
