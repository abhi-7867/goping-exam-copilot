package in.goping.exam.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.payload.ExamLifecyclePayload;
import in.goping.exam.domain.ExamEntity;
import in.goping.exam.domain.ExamSubscriptionEntity;
import in.goping.exam.repo.ExamRepository;
import in.goping.exam.repo.ExamSubscriptionRepository;
import in.goping.exam.service.EligibilityEvaluator;
import in.goping.exam.service.EligibilityEvaluator.CandidateCriteria;
import in.goping.exam.service.EligibilityEvaluator.EvaluationResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/exams")
public class ExamController {

    private final ExamRepository examRepository;
    private final ExamSubscriptionRepository subscriptionRepository;
    private final EligibilityEvaluator evaluator;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    public ExamController(
            ExamRepository examRepository,
            ExamSubscriptionRepository subscriptionRepository,
            EligibilityEvaluator evaluator,
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper
    ) {
        this.examRepository = examRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.evaluator = evaluator;
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
    }

    public record SubscribeRequest(
            @NotBlank @Pattern(regexp = "WEB_PUSH|EMAIL|TELEGRAM") String channel
    ) {
    }

    public record LifecycleUpdateRequest(
            boolean correctionOpen,
            Instant correctionEndsAt,
            Instant deadlineAt
    ) {
    }

    public record EligibleExamView(ExamEntity exam, EvaluationResult match) {
    }

    @GetMapping
    public List<ExamEntity> listExams() {
        return examRepository.findAll();
    }

    @GetMapping("/{slug}")
    public ExamEntity getBySlug(@PathVariable String slug) {
        return examRepository.findBySlug(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found."));
    }

    @GetMapping("/eligible")
    public List<EligibleExamView> listEligible(
            @RequestParam(required = false) LocalDate dob,
            @RequestParam(defaultValue = "GEN") String category,
            @RequestParam(defaultValue = "GRADUATE_ANY") String degree,
            @RequestParam(defaultValue = "Uttar Pradesh") String domicile
    ) {
        CandidateCriteria criteria = new CandidateCriteria(dob, category, degree, domicile);
        return examRepository.findAll().stream()
                .map(exam -> new EligibleExamView(exam, evaluator.evaluate(exam, criteria)))
                .toList();
    }

    @PostMapping("/{examId}/subscriptions")
    @Transactional
    public ExamSubscriptionEntity subscribe(
            @PathVariable String examId,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @Valid @RequestBody SubscribeRequest request
    ) {
        if (userId == null || userId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        ExamEntity exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found."));

        return subscriptionRepository
                .findByExamIdAndUserIdAndChannel(examId, userId, request.channel())
                .orElseGet(() -> subscriptionRepository.save(
                        new ExamSubscriptionEntity(examId, exam.getPortalId(), userId, request.channel())));
    }

    @DeleteMapping("/{examId}/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void unsubscribe(
            @PathVariable String examId,
            @RequestParam String channel,
            @RequestHeader(value = "X-User-Id", required = false) String userId
    ) {
        if (userId == null || userId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        subscriptionRepository.deleteByExamIdAndUserIdAndChannel(examId, userId, channel);
    }

    @PutMapping("/{examId}/lifecycle")
    @Transactional
    public ExamEntity updateLifecycle(
            @PathVariable String examId,
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @RequestBody LifecycleUpdateRequest request
    ) throws Exception {
        if (!"ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ADMIN role required.");
        }

        ExamEntity exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found."));
        exam.updateLifecycle(request.correctionOpen(), request.correctionEndsAt(), request.deadlineAt());
        ExamEntity saved = examRepository.save(exam);

        ExamLifecyclePayload payload = new ExamLifecyclePayload(
                saved.getId(),
                saved.getSlug(),
                saved.getPortalId(),
                saved.getTitle(),
                saved.isCorrectionOpen(),
                saved.getDeadlineAt(),
                saved.getCorrectionEndsAt(),
                saved.isCorrectionOpen() ? "CORRECTION_OPENED" : "EXAM_UPDATED"
        );
        EventEnvelope<ExamLifecyclePayload> env = EventEnvelope.v1("EXAM_LIFECYCLE_UPDATED", payload);
        kafkaTemplate.send(EventTopics.EXAM_LIFECYCLE_EVENTS, saved.getId(), objectMapper.writeValueAsString(env));
        return saved;
    }
}
