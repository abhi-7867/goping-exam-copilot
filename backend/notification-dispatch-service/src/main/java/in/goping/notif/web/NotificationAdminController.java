package in.goping.notif.web;

import in.goping.events.EventTopics;
import in.goping.notif.domain.DlqAuditRecordEntity;
import in.goping.notif.repo.DlqAuditRepository;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * Admin endpoints restricted strictly via gateway-verified {@code X-User-Role: ADMIN} header.
 */
@RestController
@RequestMapping("/api/v1/notifications/dlq")
public class NotificationAdminController {

    private final DlqAuditRepository dlqRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public NotificationAdminController(
            DlqAuditRepository dlqRepository,
            KafkaTemplate<String, String> kafkaTemplate
    ) {
        this.dlqRepository = dlqRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @GetMapping
    public List<DlqAuditRecordEntity> listDlqRecords(
            @RequestHeader(value = "X-User-Role", required = false) String role
    ) {
        requireAdmin(role);
        return dlqRepository.findAllByOrderByFailedAtDesc();
    }

    @PostMapping("/{id}/replay")
    @Transactional
    public DlqAuditRecordEntity replayDlqRecord(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Role", required = false) String role
    ) {
        requireAdmin(role);
        DlqAuditRecordEntity record = dlqRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "DLQ record not found."));

        kafkaTemplate.send(EventTopics.EXAM_ALERT_DISPATCH, record.getPartitionKey(), record.getPayloadJson());
        record.markReplayed();
        return dlqRepository.save(record);
    }

    private void requireAdmin(String role) {
        if (!"ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ADMIN role required.");
        }
    }
}
