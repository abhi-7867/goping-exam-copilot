package in.goping.events;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

/**
 * Standard versioned Kafka event envelope matching frontend SSE DTOs.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record EventEnvelope<T>(
        @NotBlank String eventId,
        @NotBlank String eventType,
        @Min(1) int schemaVersion,
        @NotNull Instant occurredAt,
        @NotNull T payload
) {
    public static final int CURRENT_SCHEMA_VERSION = 1;

    public static <T> EventEnvelope<T> v1(String eventType, T payload) {
        return new EventEnvelope<>(
                UUID.randomUUID().toString(),
                eventType,
                CURRENT_SCHEMA_VERSION,
                Instant.now(),
                payload
        );
    }

    public static <T> EventEnvelope<T> v1(String eventType, Instant occurredAt, T payload) {
        return new EventEnvelope<>(
                UUID.randomUUID().toString(),
                eventType,
                CURRENT_SCHEMA_VERSION,
                occurredAt,
                payload
        );
    }
}
