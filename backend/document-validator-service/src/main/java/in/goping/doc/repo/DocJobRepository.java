package in.goping.doc.repo;

import in.goping.doc.domain.DocJobEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocJobRepository extends JpaRepository<DocJobEntity, String> {
    List<DocJobEntity> findByBatchGroupIdOrderByCreatedAtAsc(String batchGroupId);
}
