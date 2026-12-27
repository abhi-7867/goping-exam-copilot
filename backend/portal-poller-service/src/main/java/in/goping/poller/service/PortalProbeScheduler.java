package in.goping.poller.service;

import in.goping.poller.config.PollerProperties;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.model.ProbeResult;
import in.goping.poller.repo.PortalRepository;
import in.goping.poller.service.PortalHysteresisStateMachine.HysteresisState;
import in.goping.poller.service.PortalHysteresisStateMachine.TransitionResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Coordinates jittered portal probes across horizontally scaled replicas using
 * Redis distributed locks ({@code portal:lock:poll:{portalId}}), writes raw telemetry via
 * JDBC {@code batchUpdate}, and commits transitions through the transactional outbox.
 */
@Component
public class PortalProbeScheduler {

    private static final Logger log = LoggerFactory.getLogger(PortalProbeScheduler.class);

    private final PortalRepository repository;
    private final PortalRedisStore redisStore;
    private final PortalProbeClient probeClient;
    private final PortalHysteresisStateMachine stateMachine;
    private final PortalTransitionService transitionService;
    private final PollerProperties props;

    public PortalProbeScheduler(
            PortalRepository repository,
            PortalRedisStore redisStore,
            PortalProbeClient probeClient,
            PortalHysteresisStateMachine stateMachine,
            PortalTransitionService transitionService,
            PollerProperties props
    ) {
        this.repository = repository;
        this.redisStore = redisStore;
        this.probeClient = probeClient;
        this.stateMachine = stateMachine;
        this.transitionService = transitionService;
        this.props = props;
    }

    @Scheduled(fixedDelayString = "${poller.interval-min-ms:45000}", initialDelay = 5000)
    public void runProbeCycle() {
        if (!props.enabled()) {
            return;
        }

        // Apply random jitter so replicas never synchronize spikes on government portals.
        long jitterRange = Math.max(0, props.intervalMaxMs() - props.intervalMinMs());
        long maxJitterSleepMs = Math.min(5_000L, jitterRange);
        if (maxJitterSleepMs > 0) {
            try {
                Thread.sleep(ThreadLocalRandom.current().nextLong(0, maxJitterSleepMs));
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            }
        }

        List<PortalTarget> targets = repository.findEnabledTargets();
        List<ProbeResult> rawLogsBatch = new ArrayList<>(targets.size());
        Duration lockTtl = Duration.ofSeconds(props.lockTtlSeconds());

        for (PortalTarget target : targets) {
            Optional<String> lockToken = redisStore.tryAcquirePollLock(target.portalId(), lockTtl);
            if (lockToken.isEmpty()) {
                log.debug("Skipping {} — another replica holds the poll lock.", target.portalId());
                continue;
            }

            try {
                ProbeResult result = probeClient.probe(target).block(Duration.ofSeconds(12));
                if (result == null) {
                    continue;
                }

                rawLogsBatch.add(result);
                HysteresisState currentState =
                        redisStore.loadHysteresisState(target.portalId(), target.currentStatus());
                TransitionResult transition =
                        stateMachine.evaluate(currentState, result.reachable(), result.latencyMs());
                List<Integer> recentLatencies =
                        redisStore.recordLatencyAndReadSeries(target.portalId(), result.latencyMs());

                redisStore.saveStatusSnapshot(
                        target,
                        transition.nextState(),
                        result.latencyMs(),
                        result.sslDaysLeft(),
                        result.checkedAt(),
                        transition.statusNote()
                );

                // Commit state transition & outbox row atomically in PostgreSQL
                transitionService.commitTransitionAndOutbox(
                        target,
                        currentState.status(),
                        result,
                        transition,
                        recentLatencies
                );
            } catch (Exception ex) {
                log.warn("Probe cycle error for {}: {}", target.portalId(), ex.getMessage());
            } finally {
                redisStore.releasePollLock(target.portalId(), lockToken.get());
            }
        }

        // High-throughput raw log batch insert via Spring JDBC
        if (!rawLogsBatch.isEmpty()) {
            repository.batchInsertHealthLogs(rawLogsBatch);
            log.info("Flushed {} raw portal probe logs via JDBC batchUpdate.", rawLogsBatch.size());
        }
    }
}
