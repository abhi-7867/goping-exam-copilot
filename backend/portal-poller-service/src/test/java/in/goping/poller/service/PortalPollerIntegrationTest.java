package in.goping.poller.service;

import in.goping.events.EventTopics;
import in.goping.events.PortalHealthStatus;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.model.ProbeResult;
import in.goping.poller.repo.PortalRepository;
import in.goping.poller.service.PortalHysteresisStateMachine.HysteresisState;
import in.goping.poller.service.PortalHysteresisStateMachine.TransitionResult;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * End-to-end integration test verifying:
 * 1. Redis distributed lock exclusivity (SET NX EX) and safe Lua owner release.
 * 2. JDBC batchUpdate raw health log writes.
 * 3. Transactional outbox persistence & relay publishing to Kafka topic {@code portal.health.events}.
 */
@SpringBootTest(properties = {
        "poller.enabled=false",
        "poller.outbox-poll-ms=600000"
})
@Testcontainers(disabledWithoutDocker = true)
class PortalPollerIntegrationTest {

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
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> {
            String url = POSTGRES.getJdbcUrl();
            return url + (url.contains("?") ? "&" : "?") + "currentSchema=poller_schema";
        });
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        registry.add("spring.kafka.bootstrap-servers", KAFKA::getBootstrapServers);
    }

    @Autowired
    private PortalRedisStore redisStore;

    @Autowired
    private PortalRepository repository;

    @Autowired
    private PortalTransitionService transitionService;

    @Autowired
    private OutboxRelayPublisher outboxRelayPublisher;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @DisplayName("Distributed poll lock allows only one replica and prevents non-owner release")
    void shouldEnforceDistributedLockExclusivity() {
        Optional<String> lockA = redisStore.tryAcquirePollLock("ssc-nic", Duration.ofSeconds(25));
        Optional<String> lockB = redisStore.tryAcquirePollLock("ssc-nic", Duration.ofSeconds(25));

        assertThat(lockA).isPresent();
        assertThat(lockB).isEmpty();

        // Wrong owner cannot release lock
        assertThat(redisStore.releasePollLock("ssc-nic", "wrong-owner-token")).isFalse();
        assertThat(redisStore.tryAcquirePollLock("ssc-nic", Duration.ofSeconds(25))).isEmpty();

        // Correct owner releases cleanly
        assertThat(redisStore.releasePollLock("ssc-nic", lockA.get())).isTrue();
        Optional<String> lockC = redisStore.tryAcquirePollLock("ssc-nic", Duration.ofSeconds(25));
        assertThat(lockC).isPresent();
        redisStore.releasePollLock("ssc-nic", lockC.get());
    }

    @Test
    @DisplayName("Commits transition + outbox atomically, publishes to Kafka, marks published_at, and batches raw logs")
    void shouldPublishOutboxEventToKafkaAndBatchInsertLogs() {
        PortalTarget target = repository.findAllTargets().stream()
                .filter(t -> t.portalId().equals("ssc-nic"))
                .findFirst()
                .orElseThrow();

        Instant now = Instant.now();
        ProbeResult probe = new ProbeResult(
                target.portalId(), target.targetUrl(), false, 504, 0, 64, "HTTP_504", now);

        int[] inserted = repository.batchInsertHealthLogs(List.of(probe));
        assertThat(inserted).containsExactly(1);

        TransitionResult transition = new TransitionResult(
                new HysteresisState(PortalHealthStatus.DOWN, 3, 0),
                true,
                "PORTAL_OUTAGE_DETECTED",
                "Transitioned to DOWN after 3 consecutive failed probes."
        );

        var envelope = transitionService.commitTransitionAndOutbox(
                target, PortalHealthStatus.DEGRADED, probe, transition, List.of(1200, 1500, 0));

        // Relay publishes outbox row to Kafka
        int published = outboxRelayPublisher.publishPendingOutboxBatch();
        assertThat(published).isGreaterThanOrEqualTo(1);

        // Verify outbox row is marked published
        Integer unpublishedCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM poller_schema.outbox_events WHERE event_id = ? AND published_at IS NULL",
                Integer.class,
                envelope.eventId()
        );
        assertThat(unpublishedCount).isZero();

        // Verify Kafka message arrived with partition key = portalId
        Properties consumerProps = new Properties();
        consumerProps.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, KAFKA.getBootstrapServers());
        consumerProps.put(ConsumerConfig.GROUP_ID_CONFIG, "test-poller-it-" + UUID.randomUUID());
        consumerProps.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        consumerProps.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        consumerProps.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());

        try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(consumerProps)) {
            consumer.subscribe(List.of(EventTopics.PORTAL_HEALTH_EVENTS));
            ConsumerRecord<String, String> matched = null;
            long deadline = System.currentTimeMillis() + 10_000;
            while (System.currentTimeMillis() < deadline && matched == null) {
                for (ConsumerRecord<String, String> rec : consumer.poll(Duration.ofMillis(500))) {
                    if (rec.value().contains(envelope.eventId())) {
                        matched = rec;
                        break;
                    }
                }
            }
            assertThat(matched).isNotNull();
            assertThat(matched.key()).isEqualTo("ssc-nic");
            assertThat(matched.value()).contains("\"schemaVersion\":1");
            assertThat(matched.value()).contains("PORTAL_OUTAGE_DETECTED");
        }
    }
}
