package in.goping.doc.service;

import io.minio.GetPresignedObjectUrlArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.http.Method;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.util.concurrent.TimeUnit;

@Service
public class MinioStorageService {

    private final MinioClient minioClient;
    private final String bucket;
    private final int presignMinutes;

    public MinioStorageService(
            @Value("${minio.endpoint}") String endpoint,
            @Value("${minio.access-key}") String accessKey,
            @Value("${minio.secret-key}") String secretKey,
            @Value("${minio.bucket:goping-docs}") String bucket,
            @Value("${minio.presign-expiry-minutes:15}") int presignMinutes
    ) {
        this.minioClient = MinioClient.builder()
                .endpoint(endpoint)
                .credentials(accessKey, secretKey)
                .build();
        this.bucket = bucket;
        this.presignMinutes = presignMinutes;
    }

    public record UploadedObject(String objectKey, String presignedUrl, Instant expiresAt) {
    }

    /**
     * Uploads processed output to the private MinIO bucket (auto-expired after ~24h via ILM policy)
     * and returns a short-lived pre-signed GET URL.
     */
    public UploadedObject uploadAndPresign(String objectKey, byte[] data, String contentType) throws Exception {
        minioClient.putObject(
                PutObjectArgs.builder()
                        .bucket(bucket)
                        .object(objectKey)
                        .stream(new ByteArrayInputStream(data), data.length, -1)
                        .contentType(contentType)
                        .build()
        );

        String url = minioClient.getPresignedObjectUrl(
                GetPresignedObjectUrlArgs.builder()
                        .method(Method.GET)
                        .bucket(bucket)
                        .object(objectKey)
                        .expiry(presignMinutes, TimeUnit.MINUTES)
                        .build()
        );

        return new UploadedObject(objectKey, url, Instant.now().plusSeconds(presignMinutes * 60L));
    }
}
