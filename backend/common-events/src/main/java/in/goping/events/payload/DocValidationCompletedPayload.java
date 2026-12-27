package in.goping.events.payload;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

/**
 * Published on topic {@code doc.validation.completed} when the async document validator worker
 * finishes inspecting and auto-fixing a candidate upload.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record DocValidationCompletedPayload(
        String jobId,
        String userId,
        String examSlug,
        String docType,
        String status,
        int beforeSizeKb,
        int beforeWidth,
        int beforeHeight,
        Integer afterSizeKb,
        Integer afterWidth,
        Integer afterHeight,
        Integer afterDpi,
        String objectKey,
        String failureReason,
        Instant completedAt
) {
}
