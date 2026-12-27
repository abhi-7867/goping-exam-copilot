package in.goping.exam.repo;

import in.goping.exam.domain.ExamEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ExamRepository extends JpaRepository<ExamEntity, String> {
    Optional<ExamEntity> findBySlug(String slug);
}
