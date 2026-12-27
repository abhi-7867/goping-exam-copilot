package in.goping.events.payload;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

/**
 * Published on topic {@code exam.lifecycle.events} when exam notifications are created,
 * updated, or correction windows open/close.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ExamLifecyclePayload(
        String examId,
        String slug,
        String portalId,
        String title,
        boolean correctionOpen,
        Instant deadlineAt,
        Instant correctionEndsAt,
        String changeType
) {
}
