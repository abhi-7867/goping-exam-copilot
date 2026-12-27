package in.goping.exam.repo;

import in.goping.exam.domain.ExamSubscriptionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExamSubscriptionRepository extends JpaRepository<ExamSubscriptionEntity, Long> {
    List<ExamSubscriptionEntity> findByUserId(String userId);
    Optional<ExamSubscriptionEntity> findByExamIdAndUserIdAndChannel(String examId, String userId, String channel);
    void deleteByExamIdAndUserIdAndChannel(String examId, String userId, String channel);
}
