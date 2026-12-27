package in.goping.poller.service;

import in.goping.events.PortalHealthStatus;

/**
 * Anti-flapping hysteresis state machine for government exam portals.
 *
 * <ul>
 *   <li>Requires {@code failureThreshold} (default 3) consecutive failures before entering {@code DOWN}.</li>
 *   <li>Requires {@code recoveryThreshold} (default 2) consecutive healthy probes before leaving {@code DOWN} into {@code RECOVERED}.</li>
 *   <li>Requires {@code stabilizeThreshold} (default 3) consecutive healthy probes to move from {@code RECOVERED} back to {@code UP}.</li>
 *   <li>Slow healthy responses (&gt;= {@code degradedLatencyMs}) report {@code DEGRADED} without flapping to {@code DOWN}.</li>
 * </ul>
 */
public class PortalHysteresisStateMachine {

    private final int degradedLatencyMs;
    private final int failureThreshold;
    private final int recoveryThreshold;
    private final int stabilizeThreshold;

    public PortalHysteresisStateMachine(
            int degradedLatencyMs,
            int failureThreshold,
            int recoveryThreshold,
            int stabilizeThreshold
    ) {
        this.degradedLatencyMs = degradedLatencyMs;
        this.failureThreshold = Math.max(1, failureThreshold);
        this.recoveryThreshold = Math.max(1, recoveryThreshold);
        this.stabilizeThreshold = Math.max(this.recoveryThreshold + 1, stabilizeThreshold);
    }

    public record HysteresisState(
            PortalHealthStatus status,
            int consecutiveFailures,
            int consecutiveSuccesses
    ) {
    }

    public record TransitionResult(
            HysteresisState nextState,
            boolean statusChanged,
            String eventType,
            String statusNote
    ) {
    }

    public TransitionResult evaluate(HysteresisState current, boolean reachable, int latencyMs) {
        PortalHealthStatus prev = current.status() != null ? current.status() : PortalHealthStatus.UP;

        if (!reachable) {
            int failures = current.consecutiveFailures() + 1;

            if (prev == PortalHealthStatus.DOWN) {
                return new TransitionResult(
                        new HysteresisState(PortalHealthStatus.DOWN, failures, 0),
                        false,
                        "PORTAL_HEARTBEAT",
                        "Portal remains unreachable (" + failures + " consecutive failures)."
                );
            }

            if (failures >= failureThreshold) {
                return new TransitionResult(
                        new HysteresisState(PortalHealthStatus.DOWN, failures, 0),
                        true,
                        "PORTAL_OUTAGE_DETECTED",
                        "Transitioned to DOWN after " + failures + " consecutive failed probes."
                );
            }

            // Anti-flapping buffer: warn as DEGRADED until failureThreshold is met.
            PortalHealthStatus next = (prev == PortalHealthStatus.UP || prev == PortalHealthStatus.RECOVERED)
                    ? PortalHealthStatus.DEGRADED
                    : prev;
            boolean changed = next != prev;
            return new TransitionResult(
                    new HysteresisState(next, failures, 0),
                    changed,
                    changed ? "PORTAL_STATUS_CHANGED" : "PORTAL_HEARTBEAT",
                    "Transient failure " + failures + "/" + failureThreshold + " (anti-flapping hold)."
            );
        }

        // Reachable probe
        int successes = current.consecutiveSuccesses() + 1;
        boolean slow = latencyMs >= degradedLatencyMs;

        if (prev == PortalHealthStatus.DOWN) {
            if (successes >= recoveryThreshold) {
                return new TransitionResult(
                        new HysteresisState(PortalHealthStatus.RECOVERED, 0, successes),
                        true,
                        "PORTAL_RECOVERED",
                        "Recovered after " + successes + " consecutive healthy probes."
                );
            }
            return new TransitionResult(
                    new HysteresisState(PortalHealthStatus.DOWN, 0, successes),
                    false,
                    "PORTAL_HEARTBEAT",
                    "Healthy probe " + successes + "/" + recoveryThreshold + " during recovery verification."
            );
        }

        if (prev == PortalHealthStatus.RECOVERED) {
            if (slow) {
                return new TransitionResult(
                        new HysteresisState(PortalHealthStatus.DEGRADED, 0, successes),
                        true,
                        "PORTAL_STATUS_CHANGED",
                        "High latency (" + latencyMs + " ms) following recovery."
                );
            }
            if (successes >= stabilizeThreshold) {
                return new TransitionResult(
                        new HysteresisState(PortalHealthStatus.UP, 0, successes),
                        true,
                        "PORTAL_STATUS_CHANGED",
                        "Stable across " + successes + " healthy probes."
                );
            }
            return new TransitionResult(
                    new HysteresisState(PortalHealthStatus.RECOVERED, 0, successes),
                    false,
                    "PORTAL_HEARTBEAT",
                    "Stabilizing (" + successes + "/" + stabilizeThreshold + " healthy probes)."
            );
        }

        // Currently UP or DEGRADED
        PortalHealthStatus next = slow ? PortalHealthStatus.DEGRADED : PortalHealthStatus.UP;
        boolean changed = next != prev;
        String note = slow
                ? "Elevated response latency (" + latencyMs + " ms >= " + degradedLatencyMs + " ms)."
                : "Portal responding normally (" + latencyMs + " ms).";

        return new TransitionResult(
                new HysteresisState(next, 0, successes),
                changed,
                changed ? "PORTAL_STATUS_CHANGED" : "PORTAL_HEARTBEAT",
                note
        );
    }
}
