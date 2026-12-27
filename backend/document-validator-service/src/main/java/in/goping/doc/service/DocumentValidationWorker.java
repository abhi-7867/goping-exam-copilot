package in.goping.doc.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.goping.doc.domain.DocJobEntity;
import in.goping.doc.repo.DocJobRepository;
import in.goping.doc.service.ImageAutoFixProcessor.ProcessedOutput;
import in.goping.doc.service.ImageAutoFixProcessor.TargetSpec;
import in.goping.doc.service.MagicByteInspector.DetectedType;
import in.goping.events.EventEnvelope;
import in.goping.events.EventTopics;
import in.goping.events.payload.DocValidationCompletedPayload;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class DocumentValidationWorker {

    private static final Logger log = LoggerFactory.getLogger(DocumentValidationWorker.class);

    private final DocJobRepository jobRepository;
    private final ImageAutoFixProcessor processor;
    private final MinioStorageService storageService;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    public DocumentValidationWorker(
            DocJobRepository jobRepository,
            ImageAutoFixProcessor processor,
            MinioStorageService storageService,
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper
    ) {
        this.jobRepository = jobRepository;
        this.processor = processor;
        this.storageService = storageService;
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
    }

    @Async
    public void processAsync(String jobId, byte[] rawBytes, DetectedType detectedType, TargetSpec spec) {
        DocJobEntity job = jobRepository.findById(jobId).orElse(null);
        if (job == null) return;

        job.markProcessing();
        jobRepository.save(job);

        try {
            if (detectedType == DetectedType.PDF) {
                processor.validatePdfAndCountPages(rawBytes);
                int sizeKb = Math.max(1, (int) Math.round(rawBytes.length / 1024.0));
                if (sizeKb > spec.maxKb()) {
                    throw new IllegalArgumentException(
                            "PDF size (" + sizeKb + " KB) exceeds allowed limit (" + spec.maxKb() + " KB).");
                }
                String key = "fixed/" + job.getUserId() + "/" + job.getJobId() + ".pdf";
                var uploaded = storageService.uploadAndPresign(key, rawBytes, "application/pdf");
                job.markCompleted(spec.width(), spec.height(), sizeKb, spec.width(), spec.height(),
                        spec.dpi(), uploaded.objectKey(), uploaded.presignedUrl(), uploaded.expiresAt());
            } else {
                ProcessedOutput out = processor.fixImageToTargetSpec(rawBytes, spec);
                String key = "fixed/" + job.getUserId() + "/" + job.getJobId() + ".jpg";
                var uploaded = storageService.uploadAndPresign(key, out.bytes(), "image/jpeg");
                job.markCompleted(out.beforeWidth(), out.beforeHeight(), out.afterKb(),
                        out.afterWidth(), out.afterHeight(), out.dpi(),
                        uploaded.objectKey(), uploaded.presignedUrl(), uploaded.expiresAt());
            }

            jobRepository.save(job);
            emitCompletionEvent(job);
        } catch (Exception ex) {
            log.warn("Document job {} failed: {}", jobId, ex.getMessage());
            job.markFailed(ex.getMessage() != null ? ex.getMessage() : "Processing failed.");
            jobRepository.save(job);
            emitCompletionEvent(job);
        }
    }

    private void emitCompletionEvent(DocJobEntity job) {
        try {
            DocValidationCompletedPayload payload = new DocValidationCompletedPayload(
                    job.getJobId(),
                    job.getUserId(),
                    job.getExamSlug(),
                    job.getDocType(),
                    job.getStatus(),
                    job.getBeforeKb(),
                    job.getBeforeWidth(),
                    job.getBeforeHeight(),
                    job.getAfterKb(),
                    job.getAfterWidth(),
                    job.getAfterHeight(),
                    job.getAfterDpi(),
                    job.getObjectKey(),
                    job.getFailureReason(),
                    Instant.now()
            );
            EventEnvelope<DocValidationCompletedPayload> env =
                    EventEnvelope.v1(EventTopics.DOC_VALIDATION_COMPLETED, payload);
            kafkaTemplate.send(EventTopics.DOC_VALIDATION_COMPLETED, job.getUserId(), objectMapper.writeValueAsString(env));
        } catch (Exception ex) {
            log.error("Failed publishing doc.validation.completed for job {}: {}", job.getJobId(), ex.getMessage());
        }
    }
}
