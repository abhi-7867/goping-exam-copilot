package in.goping.poller.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "poller")
public record PollerProperties(
        boolean enabled,
        long intervalMinMs,
        long intervalMaxMs,
        long lockTtlSeconds,
        int connectTimeoutMs,
        int readTimeoutMs,
        int degradedLatencyMs,
        int failureThreshold,
        int recoveryThreshold,
        int stabilizeThreshold,
        long outboxPollMs,
        int outboxBatchSize
) {
}
