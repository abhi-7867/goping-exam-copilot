package in.goping.events;

/**
 * Canonical Kafka topic names shared across all GoPing microservices.
 */
public final class EventTopics {

    public static final String PORTAL_HEALTH_EVENTS = "portal.health.events";
    public static final String PORTAL_HEALTH_RAW = "portal.health.raw";
    public static final String EXAM_LIFECYCLE_EVENTS = "exam.lifecycle.events";
    public static final String DOC_VALIDATION_COMPLETED = "doc.validation.completed";
    public static final String EXAM_ALERT_DISPATCH = "exam.alert.dispatch";
    public static final String EXAM_ALERT_RETRY_1M = "exam.alert.dispatch.retry-1m";
    public static final String EXAM_ALERT_RETRY_5M = "exam.alert.dispatch.retry-5m";
    public static final String EXAM_ALERT_DLQ = "exam.alert.dlq";
    public static final String PORTAL_SSE_REDIS_CHANNEL = "portal:sse:broadcast";

    private EventTopics() {
    }
}
