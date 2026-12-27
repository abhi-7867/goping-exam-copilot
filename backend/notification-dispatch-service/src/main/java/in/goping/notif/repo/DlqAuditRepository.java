package in.goping.notif.repo;

import in.goping.notif.domain.DlqAuditRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DlqAuditRepository extends JpaRepository<DlqAuditRecordEntity, Long> {
    List<DlqAuditRecordEntity> findAllByOrderByFailedAtDesc();
}
