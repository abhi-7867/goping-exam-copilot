package in.goping.notif.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "dlq_audit_records", schema = "notif_schema")
public class DlqAuditRecordEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "message_id", nullable = false, unique = true, length = 64)
    private String messageId;

    @Column(nullable = false, length = 128)
    private String topic;

    @Column(name = "partition_key", length = 128)
    private String partitionKey;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "error_reason", nullable = false, columnDefinition = "text")
    private String errorReason;

    @Column(name = "headers_json", columnDefinition = "text")
    private String headersJson;

    @Column(name = "payload_json", nullable = false, columnDefinition = "text")
    private String payloadJson;

    @Column(name = "failed_at", nullable = false)
    private Instant failedAt;

    @Column(name = "replayed_at")
    private Instant replayedAt;

    protected DlqAuditRecordEntity() {
    }

    public DlqAuditRecordEntity(
            String messageId, String topic, String partitionKey,
            int attemptCount, String errorReason, String headersJson, String payloadJson
    ) {
        this.messageId = messageId;
        this.topic = topic;
        this.partitionKey = partitionKey;
        this.attemptCount = attemptCount;
        this.errorReason = errorReason;
        this.headersJson = headersJson;
        this.payloadJson = payloadJson;
        this.failedAt = Instant.now();
    }

    public void markReplayed() {
        this.replayedAt = Instant.now();
        this.attemptCount += 1;
    }

    public Long getId() { return id; }
    public String getMessageId() { return messageId; }
    public String getTopic() { return topic; }
    public String getPartitionKey() { return partitionKey; }
    public int getAttemptCount() { return attemptCount; }
    public String getErrorReason() { return errorReason; }
    public String getHeadersJson() { return headersJson; }
    public String getPayloadJson() { return payloadJson; }
    public Instant getFailedAt() { return failedAt; }
    public Instant getReplayedAt() { return replayedAt; }
}
