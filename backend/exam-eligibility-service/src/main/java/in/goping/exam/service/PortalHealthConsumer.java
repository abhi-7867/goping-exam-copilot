package in.goping.exam.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.PortalHealthStatus;
import in.goping.events.payload.ExamAlertDispatchPayload;
import in.goping.events.payload.PortalHealthPayload;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.Acknowledgment;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Consumes {@code portal.health.events} with manual acknowledgment:
 * 1. Refreshes Redis portal status cache and broadcasts to Redis Pub/Sub for multi-pod SSE.
 * 2. On significant transitions (DOWN / RECOVERED), streams subscribed users using
 *    zero-offset **keyset pagination** ({@code WHERE id > :lastId ORDER BY id LIMIT 500})
 *    via {@link NamedParameterJdbcTemplate} and emits to {@code exam.alert.dispatch} (key {@code userId}).
 */
@Component
public class PortalHealthConsumer {

    private static final Logger log = LoggerFactory.getLogger(PortalHealthConsumer.class);

    private final NamedParameterJdbcTemplate namedJdbc;
    private final StringRedisTemplate redis;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final int batchSize;

    public PortalHealthConsumer(
            NamedParameterJdbcTemplate namedJdbc,
            StringRedisTemplate redis,
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper,
            @Value("${eligibility.fanout-batch-size:500}") int batchSize
    ) {
        this.namedJdbc = namedJdbc;
        this.redis = redis;
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.batchSize = Math.max(50, batchSize);
    }

    private record SubRow(long id, String examId, String userId, String channel) {
    }

    @KafkaListener(topics = EventTopics.PORTAL_HEALTH_EVENTS, groupId = "exam-eligibility-service")
    public void onPortalHealthEvent(String messageJson, Acknowledgment ack) {
        try {
            EventEnvelope<PortalHealthPayload> envelope = objectMapper.readValue(
                    messageJson,
                    new TypeReference<>() {}
            );
            PortalHealthPayload payload = envelope.payload();

            // 1. Refresh fast Redis status snapshot cache & broadcast for multi-pod SSE fan-out.
            redis.opsForValue().set(
                    "portal:latest:" + payload.portalId(),
                    messageJson,
                    Duration.ofHours(6)
            );
            redis.convertAndSend(EventTopics.PORTAL_SSE_REDIS_CHANNEL, messageJson);

            // 2. Only fan out user alerts on actionable transitions (avoid heartbeat alert spam).
            if (payload.status() == PortalHealthStatus.DOWN
                    || payload.status() == PortalHealthStatus.RECOVERED) {
                fanOutAlertsWithKeysetPagination(envelope.eventId(), payload);
            }

            ack.acknowledge();
        } catch (Exception ex) {
            log.error("Failed processing portal.health.events message: {}", ex.getMessage(), ex);
            // Do not acknowledge on transient error so Kafka redelivers cleanly.
            throw new IllegalStateException("Portal health consumer processing failed", ex);
        }
    }

    private void fanOutAlertsWithKeysetPagination(String sourceEventId, PortalHealthPayload payload) throws Exception {
        long lastId = 0L;
        int dispatched = 0;

        while (true) {
            MapSqlParameterSource params = new MapSqlParameterSource()
                    .addValue("portalId", payload.portalId())
                    .addValue("lastId", lastId)
                    .addValue("limit", batchSize);

            List<SubRow> batch = namedJdbc.query(
                    """
                    SELECT id, exam_id, user_id, channel
                    FROM exam_schema.exam_subscriptions
                    WHERE portal_id = :portalId AND id > :lastId
                    ORDER BY id ASC
                    LIMIT :limit
                    """,
                    params,
                    (rs, rowNum) -> new SubRow(
                            rs.getLong("id"),
                            rs.getString("exam_id"),
                            rs.getString("user_id"),
                            rs.getString("channel")
                    )
            );

            if (batch.isEmpty()) {
                break;
            }

            for (SubRow sub : batch) {
                ExamAlertDispatchPayload alertPayload = new ExamAlertDispatchPayload(
                        UUID.randomUUID().toString(),
                        sub.examId(),
                        payload.portalId(),
                        sub.userId(),
                        sub.channel(),
                        payload.status() == PortalHealthStatus.DOWN ? "PORTAL_OUTAGE" : "PORTAL_RECOVERED",
                        Map.of(
                                "sourceEventId", sourceEventId,
                                "portalName", payload.portalName(),
                                "status", payload.status().name(),
                                "latencyMs", String.valueOf(payload.latencyMs())
                        ),
                        Instant.now()
                );

                EventEnvelope<ExamAlertDispatchPayload> outEnvelope =
                        EventEnvelope.v1("EXAM_ALERT_DISPATCH", alertPayload);
                String outJson = objectMapper.writeValueAsString(outEnvelope);
                kafkaTemplate.send(EventTopics.EXAM_ALERT_DISPATCH, sub.userId(), outJson);
                dispatched++;
            }

            lastId = batch.get(batch.size() - 1).id();
            if (batch.size() < batchSize) {
                break;
            }
        }

        log.info("Dispatched {} {} alerts for portal {} using keyset pagination.",
                dispatched, payload.status(), payload.portalId());
    }
}
