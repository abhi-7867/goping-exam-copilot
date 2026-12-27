package in.goping.auth.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Candidate eligibility attributes only. NEVER stores government portal passwords or OTPs.
 */
@Entity
@Table(name = "user_profiles", schema = "auth_schema")
public class UserProfileEntity {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "dob")
    private LocalDate dob;

    @Column(nullable = false, length = 16)
    private String category = "GEN";

    @Column(name = "highest_degree", nullable = false, length = 64)
    private String highestDegree = "GRADUATE_ANY";

    @Column(name = "domicile_state", nullable = false, length = 64)
    private String domicileState = "Uttar Pradesh";

    @Column(name = "channels", nullable = false, length = 128)
    private String channels = "WEB_PUSH";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserProfileEntity() {
    }

    public UserProfileEntity(UUID userId) {
        this.userId = userId;
        this.updatedAt = Instant.now();
    }

    public UUID getUserId() { return userId; }
    public LocalDate getDob() { return dob; }
    public void setDob(LocalDate dob) { this.dob = dob; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getHighestDegree() { return highestDegree; }
    public void setHighestDegree(String highestDegree) { this.highestDegree = highestDegree; }
    public String getDomicileState() { return domicileState; }
    public void setDomicileState(String domicileState) { this.domicileState = domicileState; }
    public String getChannels() { return channels; }
    public void setChannels(String channels) { this.channels = channels; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void touch() { this.updatedAt = Instant.now(); }
}
