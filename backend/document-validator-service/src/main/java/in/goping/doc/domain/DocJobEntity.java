package in.goping.doc.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "doc_jobs", schema = "doc_schema")
public class DocJobEntity {

    @Id
    @Column(name = "job_id", length = 64)
    private String jobId;

    @Column(name = "batch_group_id", length = 64)
    private String batchGroupId;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "candidate_label", length = 120)
    private String candidateLabel;

    @Column(name = "exam_slug", nullable = false, length = 128)
    private String examSlug;

    @Column(name = "doc_type", nullable = false, length = 32)
    private String docType;

    @Column(nullable = false, length = 24)
    private String status;

    @Column(name = "original_filename", nullable = false, length = 255)
    private String originalFilename;

    @Column(name = "detected_mime", length = 64)
    private String detectedMime;

    @Column(name = "before_kb", nullable = false)
    private int beforeKb;

    @Column(name = "before_width", nullable = false)
    private int beforeWidth;

    @Column(name = "before_height", nullable = false)
    private int beforeHeight;

    @Column(name = "after_kb")
    private Integer afterKb;

    @Column(name = "after_width")
    private Integer afterWidth;

    @Column(name = "after_height")
    private Integer afterHeight;

    @Column(name = "after_dpi")
    private Integer afterDpi;

    @Column(name = "object_key", length = 255)
    private String objectKey;

    @Column(name = "download_url", columnDefinition = "text")
    private String downloadUrl;

    @Column(name = "download_expires")
    private Instant downloadExpires;

    @Column(name = "failure_reason", columnDefinition = "text")
    private String failureReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    protected DocJobEntity() {
    }

    public DocJobEntity(
            String jobId,
            String batchGroupId,
            String userId,
            String candidateLabel,
            String examSlug,
            String docType,
            String originalFilename,
            String detectedMime,
            int beforeKb
    ) {
        this.jobId = jobId;
        this.batchGroupId = batchGroupId;
        this.userId = userId;
        this.candidateLabel = candidateLabel;
        this.examSlug = examSlug;
        this.docType = docType;
        this.status = "QUEUED";
        this.originalFilename = originalFilename;
        this.detectedMime = detectedMime;
        this.beforeKb = beforeKb;
        this.createdAt = Instant.now();
    }

    public void markProcessing() {
        this.status = "PROCESSING";
    }

    public void markCompleted(
            int beforeWidth,
            int beforeHeight,
            int afterKb,
            int afterWidth,
            int afterHeight,
            int afterDpi,
            String objectKey,
            String downloadUrl,
            Instant downloadExpires
    ) {
        this.status = "COMPLETED";
        this.beforeWidth = beforeWidth;
        this.beforeHeight = beforeHeight;
        this.afterKb = afterKb;
        this.afterWidth = afterWidth;
        this.afterHeight = afterHeight;
        this.afterDpi = afterDpi;
        this.objectKey = objectKey;
        this.downloadUrl = downloadUrl;
        this.downloadExpires = downloadExpires;
        this.completedAt = Instant.now();
    }

    public void markFailed(String reason) {
        this.status = "FAILED";
        this.failureReason = reason;
        this.completedAt = Instant.now();
    }

    public String getJobId() { return jobId; }
    public String getBatchGroupId() { return batchGroupId; }
    public String getUserId() { return userId; }
    public String getCandidateLabel() { return candidateLabel; }
    public String getExamSlug() { return examSlug; }
    public String getDocType() { return docType; }
    public String getStatus() { return status; }
    public String getOriginalFilename() { return originalFilename; }
    public String getDetectedMime() { return detectedMime; }
    public int getBeforeKb() { return beforeKb; }
    public int getBeforeWidth() { return beforeWidth; }
    public int getBeforeHeight() { return beforeHeight; }
    public Integer getAfterKb() { return afterKb; }
    public Integer getAfterWidth() { return afterWidth; }
    public Integer getAfterHeight() { return afterHeight; }
    public Integer getAfterDpi() { return afterDpi; }
    public String getObjectKey() { return objectKey; }
    public String getDownloadUrl() { return downloadUrl; }
    public Instant getDownloadExpires() { return downloadExpires; }
    public String getFailureReason() { return failureReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getCompletedAt() { return completedAt; }
}
