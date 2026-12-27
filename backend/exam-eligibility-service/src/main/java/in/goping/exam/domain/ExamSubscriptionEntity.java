package in.goping.exam.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
        name = "exam_subscriptions",
        schema = "exam_schema",
        uniqueConstraints = @UniqueConstraint(columnNames = {"exam_id", "user_id", "channel"})
)
public class ExamSubscriptionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "exam_id", nullable = false, length = 64)
    private String examId;

    @Column(name = "portal_id", nullable = false, length = 64)
    private String portalId;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(nullable = false, length = 24)
    private String channel;

    @Column(name = "subscribed_at", nullable = false)
    private Instant subscribedAt;

    protected ExamSubscriptionEntity() {
    }

    public ExamSubscriptionEntity(String examId, String portalId, String userId, String channel) {
        this.examId = examId;
        this.portalId = portalId;
        this.userId = userId;
        this.channel = channel;
        this.subscribedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getExamId() { return examId; }
    public String getPortalId() { return portalId; }
    public String getUserId() { return userId; }
    public String getChannel() { return channel; }
    public Instant getSubscribedAt() { return subscribedAt; }
}
