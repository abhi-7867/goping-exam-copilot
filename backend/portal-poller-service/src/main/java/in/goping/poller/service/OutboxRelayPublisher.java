package in.goping.poller.service;

import in.goping.poller.config.PollerProperties;
import in.goping.poller.repo.PortalRepository;
import in.goping.poller.repo.PortalRepository.OutboxRow;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Scheduled Outbox relay publishing unpublished rows from {@code poller_schema.outbox_events}
 * to Kafka ({@code portal.health.events}) with partition key {@code portalId}, {@code acks=all},
 * and {@code enable.idempotence=true}.
 */
@Component
public class OutboxRelayPublisher {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelayPublisher.class);

    private final PortalRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final PollerProperties props;

    public OutboxRelayPublisher(
            PortalRepository repository,
            KafkaTemplate<String, String> kafkaTemplate,
            PollerProperties props
    ) {
        this.repository = repository;
        this.kafkaTemplate = kafkaTemplate;
        this.props = props;
    }

    @Scheduled(fixedDelayString = "${poller.outbox-poll-ms:2000}")
    @Transactional
    public int publishPendingOutboxBatch() {
        List<OutboxRow> rows = repository.lockUnpublishedOutboxEvents(props.outboxBatchSize());
        int publishedCount = 0;

        for (OutboxRow row : rows) {
            try {
                kafkaTemplate.send(row.topic(), row.partitionKey(), row.payloadJson())
                        .get(10, TimeUnit.SECONDS);
                repository.markOutboxPublished(row.id());
                publishedCount++;
            } catch (Exception ex) {
                log.warn("Outbox relay paused at eventId={} topic={}: {}",
                        row.eventId(), row.topic(), ex.getMessage());
                // Stop batch on failure to preserve per-portal ordering; next tick retries.
                break;
            }
        }

        return publishedCount;
    }
}
