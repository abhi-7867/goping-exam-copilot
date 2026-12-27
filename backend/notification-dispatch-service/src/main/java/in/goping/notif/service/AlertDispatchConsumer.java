package in.goping.notif.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.payload.ExamAlertDispatchPayload;
import in.goping.events.payload.ExamAlertDlqPayload;
import in.goping.notif.channel.NotificationChannelAdapter;
import in.goping.notif.domain.DlqAuditRecordEntity;
import in.goping.notif.domain.NotificationLogEntity;
import in.goping.notif.repo.DlqAuditRepository;
import in.goping.notif.repo.NotificationLogRepository;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.header.Header;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.Acknowledgment;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Consumes {@code exam.alert.dispatch} (and exponential retry topics {@code retry-1m}, {@code retry-5m})
 * with manual acknowledgment, Redis deduplication ({@code alert:dedup:{eventId}:{userId}:{ch}} ~45m),
 * Redis anti-spam cooldown ({@code alert:cooldown:{portalId}:{userId}} ~30m), recovery cohort staggering,
 * and dead-letter routing to {@code exam.alert.dlq}.
 */
@Service
public class AlertDispatchConsumer {

    private static final Logger log = LoggerFactory.getLogger(AlertDispatchConsumer.class);

    public static final String HEADER_ATTEMPT = "x-retry-attempt";
    public static final String HEADER_ERROR = "x-last-error";

    private final Map<String, NotificationChannelAdapter> adapters;
    private final StringRedisTemplate redis;
    private final NotificationLogRepository logRepository;
    private final DlqAuditRepository dlqRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final Duration dedupTtl;
    private final Duration cooldownTtl;
    private final long maxCohortJitterMs;

    public AlertDispatchConsumer(
            List<NotificationChannelAdapter> adapterList,
            StringRedisTemplate redis,
            NotificationLogRepository logRepository,
            DlqAuditRepository dlqRepository,
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper,
            @Value("${notifications.dedup-ttl-minutes:45}") long dedupMinutes,
            @Value("${notifications.cooldown-ttl-minutes:30}") long cooldownMinutes,
            @Value("${notifications.max-cohort-jitter-ms:1500}") long maxCohortJitterMs
    ) {
        this.adapters = new HashMap<>();
        for (NotificationChannelAdapter adapter : adapterList) {
            this.adapters.put(adapter.channel().toUpperCase(), adapter);
        }
        this.redis = redis;
        this.logRepository = logRepository;
        this.dlqRepository = dlqRepository;
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.dedupTtl = Duration.ofMinutes(dedupMinutes);
        this.cooldownTtl = Duration.ofMinutes(cooldownMinutes);
        this.maxCohortJitterMs = Math.max(0L, maxCohortJitterMs);
    }

    @KafkaListener(
            topics = {
                    EventTopics.EXAM_ALERT_DISPATCH,
                    EventTopics.EXAM_ALERT_RETRY_1M,
                    EventTopics.EXAM_ALERT_RETRY_5M
            },
            groupId = "notification-dispatch-service"
    )
    public void consume(ConsumerRecord<String, String> record, Acknowledgment ack) {
        int attempt = readAttemptHeader(record);
        try {
            processRecord(record, attempt);
            ack.acknowledge();
        } catch (Exception ex) {
            routeToRetryOrDlq(record, attempt, ex);
            // Acknowledge current topic record ONLY after retry/DLQ handoff succeeds.
            ack.acknowledge();
        }
    }

    private void processRecord(ConsumerRecord<String, String> record, int attempt) throws Exception {
        EventEnvelope<ExamAlertDispatchPayload> env = objectMapper.readValue(
                record.value(), new TypeReference<>() {});
        ExamAlertDispatchPayload alert = env.payload();

        NotificationChannelAdapter adapter = adapters.get(alert.channel().toUpperCase());
        if (adapter == null) {
            throw new IllegalArgumentException("Unsupported notification channel: " + alert.channel());
        }

        // 1. Redis Deduplication: alert:dedup:{eventId}:{userId}:{ch} (SET NX EX ~45m)
        String dedupKey = "alert:dedup:" + env.eventId() + ":" + alert.userId() + ":" + alert.channel();
        Boolean firstSeen = redis.opsForValue().setIfAbsent(dedupKey, "1", dedupTtl);
        if (!Boolean.TRUE.equals(firstSeen)) {
            logRepository.save(new NotificationLogEntity(
                    env.eventId(), alert.alertId(), alert.userId(), alert.portalId(),
                    alert.examId(), alert.channel(), "SKIPPED_DEDUP", null));
            return;
        }

        // 2. Redis Anti-Flapping Cooldown: alert:cooldown:{portalId}:{userId} (SET NX EX ~30m)
        String cooldownKey = "alert:cooldown:" + alert.portalId() + ":" + alert.userId();
        Boolean cooldownAllowed = redis.opsForValue().setIfAbsent(cooldownKey, "1", cooldownTtl);
        if (!Boolean.TRUE.equals(cooldownAllowed)) {
            logRepository.save(new NotificationLogEntity(
                    env.eventId(), alert.alertId(), alert.userId(), alert.portalId(),
                    alert.examId(), alert.channel(), "SKIPPED_COOLDOWN", null));
            return;
        }

        // 3. Recovery burst cohort staggering to soften thundering-herd spikes
        if ("PORTAL_RECOVERED".equalsIgnoreCase(alert.templateCode()) && maxCohortJitterMs > 0) {
            long jitter = ThreadLocalRandom.current().nextLong(0, maxCohortJitterMs);
            if (jitter > 0) {
                Thread.sleep(jitter);
            }
        }

        try {
            adapter.send(alert);
            logRepository.save(new NotificationLogEntity(
                    env.eventId(), alert.alertId(), alert.userId(), alert.portalId(),
                    alert.examId(), alert.channel(), "SENT", null));
        } catch (Exception sendEx) {
            // Release dedup + cooldown keys so retry attempts can legitimately re-run.
            redis.delete(dedupKey);
            redis.delete(cooldownKey);
            logRepository.save(new NotificationLogEntity(
                    env.eventId(), alert.alertId(), alert.userId(), alert.portalId(),
                    alert.examId(), alert.channel(), "FAILED", summarizeError(sendEx)));
            throw sendEx;
        }
    }

    private void routeToRetryOrDlq(ConsumerRecord<String, String> record, int attempt, Exception ex) {
        String errorSummary = summarizeError(ex);
        int nextAttempt = attempt + 1;

        String targetTopic;
        if (attempt == 0) {
            targetTopic = EventTopics.EXAM_ALERT_RETRY_1M;
        } else if (attempt == 1) {
            targetTopic = EventTopics.EXAM_ALERT_RETRY_5M;
        } else {
            sendToDlq(record, nextAttempt, errorSummary);
            return;
        }

        ProducerRecord<String, String> retryRecord =
                new ProducerRecord<>(targetTopic, record.key(), record.value());
        retryRecord.headers().add(HEADER_ATTEMPT, String.valueOf(nextAttempt).getBytes(StandardCharsets.UTF_8));
        retryRecord.headers().add(HEADER_ERROR, errorSummary.getBytes(StandardCharsets.UTF_8));
        kafkaTemplate.send(retryRecord);
        log.warn("Routed failed alert key={} to {} (attempt={}): {}",
                record.key(), targetTopic, nextAttempt, errorSummary);
    }

    private void sendToDlq(ConsumerRecord<String, String> record, int attempts, String errorSummary) {
        String dlqMsgId = "dlq-" + UUID.randomUUID();
        Map<String, String> headersMap = new HashMap<>();
        for (Header h : record.headers()) {
            headersMap.put(h.key(), new String(h.value(), StandardCharsets.UTF_8));
        }

        try {
            Map<String, Object> rawPayload = objectMapper.readValue(record.value(), new TypeReference<>() {});
            ExamAlertDlqPayload dlqPayload = new ExamAlertDlqPayload(
                    record.key(),
                    record.topic(),
                    errorSummary,
                    attempts,
                    Instant.now(),
                    rawPayload
            );
            String dlqJson = objectMapper.writeValueAsString(EventEnvelope.v1("EXAM_ALERT_DLQ", dlqPayload));
            kafkaTemplate.send(EventTopics.EXAM_ALERT_DLQ, record.key(), dlqJson);

            String headersJson = objectMapper.writeValueAsString(headersMap);
            dlqRepository.save(new DlqAuditRecordEntity(
                    dlqMsgId,
                    EventTopics.EXAM_ALERT_DLQ,
                    record.key(),
                    attempts,
                    errorSummary,
                    headersJson,
                    record.value()
            ));
            log.error("Sent exhausted alert key={} to {} after {} attempts: {}",
                    record.key(), EventTopics.EXAM_ALERT_DLQ, attempts, errorSummary);
        } catch (Exception wrapEx) {
            log.error("Failed persisting DLQ audit record for key={}: {}", record.key(), wrapEx.getMessage());
        }
    }

    private int readAttemptHeader(ConsumerRecord<String, String> record) {
        Header h = record.headers().lastHeader(HEADER_ATTEMPT);
        if (h == null) return 0;
        try {
            return Integer.parseInt(new String(h.value(), StandardCharsets.UTF_8));
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    private String summarizeError(Exception ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "";
        String summary = ex.getClass().getSimpleName() + (msg.isBlank() ? "" : ": " + msg);
        return summary.length() > 400 ? summary.substring(0, 400) : summary;
    }
}
