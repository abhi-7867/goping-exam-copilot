package in.goping.notif.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.payload.ExamAlertDispatchPayload;
import in.goping.notif.repo.DlqAuditRepository;
import in.goping.notif.repo.NotificationLogRepository;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.support.Acknowledgment;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies Redis deduplication, manual acknowledgment, retry topic routing, and DLQ landing
 * against real PostgreSQL, Redis, and Kafka containers.
 */
@SpringBootTest(properties = {
        "notifications.max-cohort-jitter-ms=0",
        "notifications.webpush.enabled=false",
        "spring.kafka.listener.auto-startup=false"
})
@Testcontainers(disabledWithoutDocker = true)
class NotificationDispatchIntegrationTest {

    @Container
    @SuppressWarnings("resource")
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
                    .withDatabaseName("goping")
                    .withUsername("goping")
                    .withPassword("goping_test");

    @Container
    @SuppressWarnings("resource")
    static final GenericContainer<?> REDIS =
            new GenericContainer<>(DockerImageName.parse("redis:7.4-alpine"))
                    .withExposedPorts(6379);

    @Container
    @SuppressWarnings("resource")
    static final KafkaContainer KAFKA =
            new KafkaContainer(DockerImageName.parse("apache/kafka:3.9.0"))
                    .withEnv("KAFKA_LISTENERS", "PLAINTEXT://:9092,BROKER://:9093,CONTROLLER://:9094");

    @DynamicPropertySource
    static void registerProps(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> {
            String url = POSTGRES.getJdbcUrl();
            return url + (url.contains("?") ? "&" : "?") + "currentSchema=notif_schema";
        });
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        registry.add("spring.kafka.bootstrap-servers", KAFKA::getBootstrapServers);
    }

    @Autowired
    private AlertDispatchConsumer consumer;

    @Autowired
    private NotificationLogRepository logRepository;

    @Autowired
    private DlqAuditRepository dlqRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("Deduplicates repeated event delivery using Redis alert:dedup:* key")
    void shouldDeduplicateRepeatedAlertEvent() throws Exception {
        var payload = new ExamAlertDispatchPayload(
                "alert-dedup-1", "exam-ssc-cgl-2026", "ssc-nic", "user-42",
                "WEB_PUSH", "PORTAL_OUTAGE", Map.of("status", "DOWN"), Instant.now());
        var env = EventEnvelope.v1("EXAM_ALERT_DISPATCH", payload);
        String json = objectMapper.writeValueAsString(env);

        ConsumerRecord<String, String> rec =
                new ConsumerRecord<>(EventTopics.EXAM_ALERT_DISPATCH, 0, 0L, "user-42", json);

        int[] acks = {0};
        Acknowledgment ack = () -> acks[0]++;

        consumer.consume(rec, ack);
        consumer.consume(rec, ack); // duplicate

        assertThat(acks[0]).isEqualTo(2);
        var logs = logRepository.findAll();
        assertThat(logs.stream().anyMatch(l -> "SENT".equals(l.getStatus()))).isTrue();
        assertThat(logs.stream().anyMatch(l -> "SKIPPED_DEDUP".equals(l.getStatus()))).isTrue();
    }

    @Test
    @DisplayName("Routes failing unsupported-channel event to retry-1m and finally lands in exam.alert.dlq")
    void shouldRouteToRetryAndLandInDlq() throws Exception {
        var badPayload = new ExamAlertDispatchPayload(
                "alert-fail-1", "exam-uppsc-pcs-2026", "uppsc-up", "user-99",
                "SMS_UNSUPPORTED", "PORTAL_OUTAGE", Map.of(), Instant.now());
        String json = objectMapper.writeValueAsString(EventEnvelope.v1("EXAM_ALERT_DISPATCH", badPayload));

        // Attempt 0 -> routes to retry-1m
        ConsumerRecord<String, String> rec0 =
                new ConsumerRecord<>(EventTopics.EXAM_ALERT_DISPATCH, 0, 1L, "user-99", json);
        consumer.consume(rec0, () -> {});

        // Attempt 2 -> exhausts retries and lands in DLQ + audit table
        ConsumerRecord<String, String> rec2 =
                new ConsumerRecord<>(EventTopics.EXAM_ALERT_RETRY_5M, 0, 2L, "user-99", json);
        rec2.headers().add(AlertDispatchConsumer.HEADER_ATTEMPT, "2".getBytes(StandardCharsets.UTF_8));
        consumer.consume(rec2, () -> {});

        assertThat(dlqRepository.findAllByOrderByFailedAtDesc())
                .anyMatch(d -> "user-99".equals(d.getPartitionKey())
                        && d.getErrorReason().contains("Unsupported notification channel"));

        // Verify Kafka messages landed on both retry-1m and exam.alert.dlq
        Properties props = new Properties();
        props.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, KAFKA.getBootstrapServers());
        props.put(ConsumerConfig.GROUP_ID_CONFIG, "notif-it-" + UUID.randomUUID());
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());

        try (KafkaConsumer<String, String> kc = new KafkaConsumer<>(props)) {
            kc.subscribe(List.of(EventTopics.EXAM_ALERT_RETRY_1M, EventTopics.EXAM_ALERT_DLQ));
            Set<String> seenTopics = new HashSet<>();
            long deadline = System.currentTimeMillis() + 10_000;
            while (System.currentTimeMillis() < deadline && seenTopics.size() < 2) {
                for (ConsumerRecord<String, String> r : kc.poll(Duration.ofMillis(400))) {
                    if ("user-99".equals(r.key())) {
                        seenTopics.add(r.topic());
                    }
                }
            }
            assertThat(seenTopics).contains(EventTopics.EXAM_ALERT_RETRY_1M, EventTopics.EXAM_ALERT_DLQ);
        }
    }
}
