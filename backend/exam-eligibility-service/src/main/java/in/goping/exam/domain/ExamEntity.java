package in.goping.exam.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "exams", schema = "exam_schema")
public class ExamEntity {

    @Id
    private String id;

    @Column(nullable = false, unique = true, length = 128)
    private String slug;

    @Column(name = "portal_id", nullable = false, length = 64)
    private String portalId;

    @Column(name = "portal_name", length = 128)
    private String portalName;

    @Column(length = 180)
    private String organization;

    @Column(nullable = false, length = 32)
    private String category = "CENTRAL";

    @Column(name = "advt_no", length = 80)
    private String advtNo;

    @Column(nullable = false, length = 220)
    private String title;

    @Column(columnDefinition = "text")
    private String summary;

    private Integer vacancies;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "eligibility_cfg", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> eligibilityCfg;

    @Column(name = "correction_open", nullable = false)
    private boolean correctionOpen;

    @Column(name = "correction_ends_at")
    private Instant correctionEndsAt;

    @Column(name = "deadline_at", nullable = false)
    private Instant deadlineAt;

    @Column(name = "official_url", length = 255)
    private String officialUrl;

    @Version
    @Column(nullable = false)
    private Long version;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected ExamEntity() {
    }

    public String getId() { return id; }
    public String getSlug() { return slug; }
    public String getPortalId() { return portalId; }
    public String getPortalName() { return portalName; }
    public String getOrganization() { return organization; }
    public String getCategory() { return category; }
    public String getAdvtNo() { return advtNo; }
    public String getTitle() { return title; }
    public String getSummary() { return summary; }
    public Integer getVacancies() { return vacancies; }
    public Map<String, Object> getEligibilityCfg() { return eligibilityCfg; }
    public boolean isCorrectionOpen() { return correctionOpen; }
    public Instant getCorrectionEndsAt() { return correctionEndsAt; }
    public Instant getDeadlineAt() { return deadlineAt; }
    public String getOfficialUrl() { return officialUrl; }
    public Long getVersion() { return version; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateLifecycle(boolean correctionOpen, Instant correctionEndsAt, Instant deadlineAt) {
        this.correctionOpen = correctionOpen;
        this.correctionEndsAt = correctionEndsAt;
        if (deadlineAt != null) {
            this.deadlineAt = deadlineAt;
        }
        this.updatedAt = Instant.now();
    }
}
