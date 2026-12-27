package in.goping.doc.web;

import in.goping.doc.domain.DocJobEntity;
import in.goping.doc.repo.DocJobRepository;
import in.goping.doc.service.DocumentValidationWorker;
import in.goping.doc.service.ImageAutoFixProcessor.TargetSpec;
import in.goping.doc.service.MagicByteInspector;
import in.goping.doc.service.MagicByteInspector.DetectedType;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/docs")
public class DocumentController {

    private static final long MAX_IMAGE_BYTES = 3L * 1024 * 1024; // 3 MB
    private static final long MAX_PDF_BYTES = 5L * 1024 * 1024;   // 5 MB

    private final MagicByteInspector magicByteInspector;
    private final DocJobRepository jobRepository;
    private final DocumentValidationWorker worker;

    public DocumentController(
            MagicByteInspector magicByteInspector,
            DocJobRepository jobRepository,
            DocumentValidationWorker worker
    ) {
        this.magicByteInspector = magicByteInspector;
        this.jobRepository = jobRepository;
        this.worker = worker;
    }

    @PostMapping(value = "/validate-and-fix", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.ACCEPTED)
    public DocJobEntity validateAndFix(
            @RequestPart("file") MultipartFile file,
            @RequestParam("examSlug") String examSlug,
            @RequestParam("docType") String docType,
            @RequestParam(value = "batchGroupId", required = false) String batchGroupId,
            @RequestParam(value = "candidateLabel", required = false) String candidateLabel,
            @RequestHeader(value = "X-User-Id", required = false) String userId
    ) throws IOException {
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        }

        byte[] bytes = file.getBytes();
        DetectedType detected = magicByteInspector.detect(bytes)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "Invalid file magic bytes. Only genuine JPEG, PNG, or PDF files are accepted."));

        boolean isPdf = "PDF_CERTIFICATE".equalsIgnoreCase(docType);
        if (isPdf && detected != DetectedType.PDF) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Expected a genuine PDF file.");
        }
        if (!isPdf && detected == DetectedType.PDF) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Expected a JPEG or PNG image.");
        }

        long maxBytes = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
        if (bytes.length > maxBytes) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "File exceeds allowed " + (maxBytes / (1024 * 1024)) + " MB cap.");
        }

        String jobId = "doc-" + UUID.randomUUID();
        String ownerId = (userId != null && !userId.isBlank()) ? userId : "anonymous";
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "upload";
        int beforeKb = Math.max(1, (int) Math.round(bytes.length / 1024.0));

        DocJobEntity job = new DocJobEntity(
                jobId, batchGroupId, ownerId, candidateLabel,
                examSlug, docType.toUpperCase(), originalName, detected.mimeType(), beforeKb);
        jobRepository.save(job);

        TargetSpec spec = resolveTargetSpec(examSlug, docType.toUpperCase());
        worker.processAsync(jobId, bytes, detected, spec);
        return job;
    }

    @GetMapping("/jobs/{jobId}")
    public DocJobEntity getJob(@PathVariable String jobId) {
        return jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document job not found."));
    }

    @GetMapping("/batches/{batchGroupId}")
    public List<DocJobEntity> getBatchJobs(
            @PathVariable String batchGroupId,
            @RequestHeader(value = "X-User-Role", required = false) String role
    ) {
        if (!"CYBER_CAFE_OP".equals(role) && !"ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "CYBER_CAFE_OP role required.");
        }
        return jobRepository.findByBatchGroupIdOrderByCreatedAtAsc(batchGroupId);
    }

    private TargetSpec resolveTargetSpec(String examSlug, String docType) {
        if ("PDF_CERTIFICATE".equals(docType)) {
            return new TargetSpec(1240, 1754, 50, 400, 150, true);
        }
        if ("SIGNATURE".equals(docType)) {
            if (examSlug.startsWith("rrb-")) {
                return new TargetSpec(300, 120, 30, 70, 100, true);
            }
            return new TargetSpec(280, 120, 10, 20, 200, true);
        }
        // PHOTO default specs
        if (examSlug.startsWith("rrb-")) {
            return new TargetSpec(320, 410, 30, 70, 100, false);
        }
        if (examSlug.startsWith("upsc-")) {
            return new TargetSpec(500, 500, 20, 300, 200, false);
        }
        return new TargetSpec(200, 230, 20, 50, 200, false);
    }
}
