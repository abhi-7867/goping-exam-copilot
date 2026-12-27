package in.goping.notif.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "notification_logs", schema = "notif_schema")
public class NotificationLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, length = 64)
    private String eventId;

    @Column(name = "alert_id", nullable = false, length = 64)
    private String alertId;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "portal_id", length = 64)
    private String portalId;

    @Column(name = "exam_id", length = 64)
    private String examId;

    @Column(nullable = false, length = 24)
    private String channel;

    @Column(nullable = false, length = 24)
    private String status;

    @Column(name = "error_message", columnDefinition = "text")
    private String errorMessage;

    @Column(name = "dispatched_at", nullable = false)
    private Instant dispatchedAt = Instant.now();

    protected NotificationLogEntity() {
    }

    public NotificationLogEntity(
            String eventId, String alertId, String userId, String portalId,
            String examId, String channel, String status, String errorMessage
    ) {
        this.eventId = eventId;
        this.alertId = alertId;
        this.userId = userId;
        this.portalId = portalId;
        this.examId = examId;
        this.channel = channel;
        this.status = status;
        this.errorMessage = errorMessage;
        this.dispatchedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getStatus() { return status; }
}
