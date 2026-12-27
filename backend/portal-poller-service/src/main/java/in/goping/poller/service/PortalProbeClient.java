package in.goping.poller.service;

import in.goping.poller.model.PortalTarget;
import in.goping.poller.model.ProbeResult;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.concurrent.TimeUnit;

/**
 * Non-blocking {@link WebClient} probe performing lightweight HEAD requests (with minimal GET
 * fallback on 405 Method Not Allowed) wrapped by a Resilience4j circuit breaker.
 */
@Component
public class PortalProbeClient {

    private final WebClient webClient;

    public PortalProbeClient(WebClient portalProbeWebClient) {
        this.webClient = portalProbeWebClient;
    }

    @CircuitBreaker(name = "portalProbe", fallbackMethod = "fallbackProbe")
    public Mono<ProbeResult> probe(PortalTarget target) {
        long startNanos = System.nanoTime();

        return executeRequest(target, HttpMethod.HEAD, startNanos)
                .flatMap(result -> {
                    if (Integer.valueOf(405).equals(result.httpStatus())) {
                        return executeRequest(target, HttpMethod.GET, startNanos);
                    }
                    return Mono.just(result);
                })
                .onErrorResume(ex -> Mono.just(new ProbeResult(
                        target.portalId(),
                        target.targetUrl(),
                        false,
                        null,
                        0,
                        target.sslDaysLeft(),
                        ex.getClass().getSimpleName(),
                        Instant.now()
                )));
    }

    private Mono<ProbeResult> executeRequest(PortalTarget target, HttpMethod method, long startNanos) {
        return webClient.method(method)
                .uri(target.targetUrl())
                .exchangeToMono(response -> {
                    int statusCode = response.statusCode().value();
                    int latencyMs = (int) TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos);
                    boolean reachable = statusCode < 500;
                    // Release response body cleanly without loading large HTML payloads
                    return response.releaseBody().thenReturn(new ProbeResult(
                            target.portalId(),
                            target.targetUrl(),
                            reachable,
                            statusCode,
                            latencyMs,
                            target.sslDaysLeft(),
                            reachable ? null : "HTTP_" + statusCode,
                            Instant.now()
                    ));
                });
    }

    @SuppressWarnings("unused")
    private Mono<ProbeResult> fallbackProbe(PortalTarget target, Throwable ex) {
        return Mono.just(new ProbeResult(
                target.portalId(),
                target.targetUrl(),
                false,
                null,
                0,
                target.sslDaysLeft(),
                "CIRCUIT_OPEN_" + ex.getClass().getSimpleName(),
                Instant.now()
        ));
    }
}
