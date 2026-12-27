package in.goping.poller.service;

import in.goping.events.PortalHealthStatus;
import in.goping.poller.model.PortalSnapshotDto;
import in.goping.poller.model.PortalTarget;
import in.goping.poller.service.PortalHysteresisStateMachine.HysteresisState;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Manages Redis distributed polling locks, anti-flapping hysteresis hashes,
 * and rolling ~60-probe latency lists.
 */
@Component
public class PortalRedisStore {

    private static final String LOCK_PREFIX = "portal:lock:poll:";
    private static final String STATUS_PREFIX = "portal:status:";
    private static final String LATENCY_PREFIX = "portal:latency:";
    private static final int MAX_LATENCY_POINTS = 60;
    private static final Duration LATENCY_TTL = Duration.ofHours(2);

    private static final DefaultRedisScript<Long> UNLOCK_SCRIPT = new DefaultRedisScript<>(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class
    );

    private final StringRedisTemplate redis;

    public PortalRedisStore(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /**
     * Acquires distributed lock {@code portal:lock:poll:{portalId}} using {@code SET NX EX}.
     *
     * @return opaque lock owner token if acquired, empty otherwise.
     */
    public Optional<String> tryAcquirePollLock(String portalId, Duration ttl) {
        String token = UUID.randomUUID().toString();
        Boolean acquired = redis.opsForValue().setIfAbsent(LOCK_PREFIX + portalId, token, ttl);
        return Boolean.TRUE.equals(acquired) ? Optional.of(token) : Optional.empty();
    }

    /**
     * Releases distributed lock safely only if owned by {@code ownerToken}.
     */
    public boolean releasePollLock(String portalId, String ownerToken) {
        Long deleted = redis.execute(UNLOCK_SCRIPT, List.of(LOCK_PREFIX + portalId), ownerToken);
        return deleted != null && deleted > 0L;
    }

    public HysteresisState loadHysteresisState(String portalId, PortalHealthStatus fallbackStatus) {
        Map<Object, Object> hash = redis.opsForHash().entries(STATUS_PREFIX + portalId);
        if (hash.isEmpty()) {
            return new HysteresisState(fallbackStatus, 0, 0);
        }

        PortalHealthStatus status = parseStatus(hash.get("status"), fallbackStatus);
        int failures = parseInt(hash.get("consecutiveFailures"), 0);
        int successes = parseInt(hash.get("consecutiveSuccesses"), 0);
        return new HysteresisState(status, failures, successes);
    }

    public List<Integer> recordLatencyAndReadSeries(String portalId, int latencyMs) {
        String key = LATENCY_PREFIX + portalId;
        redis.opsForList().leftPush(key, String.valueOf(Math.max(0, latencyMs)));
        redis.opsForList().trim(key, 0, MAX_LATENCY_POINTS - 1);
        redis.expire(key, LATENCY_TTL);
        return readRecentLatencies(portalId);
    }

    public List<Integer> readRecentLatencies(String portalId) {
        List<String> raw = redis.opsForList().range(LATENCY_PREFIX + portalId, 0, MAX_LATENCY_POINTS - 1);
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        // Stored newest-first via LPUSH; reverse to oldest-first for sparkline rendering.
        List<Integer> values = new ArrayList<>(raw.size());
        for (int i = raw.size() - 1; i >= 0; i--) {
            values.add(parseInt(raw.get(i), 0));
        }
        return values;
    }

    public void saveStatusSnapshot(
            PortalTarget target,
            HysteresisState state,
            int latencyMs,
            int sslDaysLeft,
            Instant checkedAt,
            String statusNote
    ) {
        String key = STATUS_PREFIX + target.portalId();
        Map<String, String> fields = new HashMap<>();
        fields.put("portalId", target.portalId());
        fields.put("portalName", target.portalName());
        fields.put("portalUrl", target.targetUrl());
        fields.put("category", target.category());
        fields.put("linkedExamIds", String.join(",", target.linkedExamIds()));
        fields.put("status", state.status().name());
        fields.put("latencyMs", String.valueOf(Math.max(0, latencyMs)));
        fields.put("sslDaysLeft", String.valueOf(sslDaysLeft));
        fields.put("consecutiveFailures", String.valueOf(state.consecutiveFailures()));
        fields.put("consecutiveSuccesses", String.valueOf(state.consecutiveSuccesses()));
        fields.put("lastCheckedAt", checkedAt.toString());
        fields.put("statusNote", statusNote != null ? statusNote : "");
        redis.opsForHash().putAll(key, fields);
        redis.expire(key, Duration.ofHours(24));
    }

    public Optional<PortalSnapshotDto> readSnapshot(PortalTarget fallbackTarget) {
        Map<Object, Object> hash = redis.opsForHash().entries(STATUS_PREFIX + fallbackTarget.portalId());
        List<Integer> latencies = readRecentLatencies(fallbackTarget.portalId());

        if (hash.isEmpty()) {
            return Optional.of(new PortalSnapshotDto(
                    fallbackTarget.portalId(),
                    fallbackTarget.portalName(),
                    fallbackTarget.currentStatus(),
                    fallbackTarget.lastLatencyMs(),
                    fallbackTarget.sslDaysLeft(),
                    fallbackTarget.lastCheckedAt() != null ? fallbackTarget.lastCheckedAt() : Instant.now(),
                    fallbackTarget.linkedExamIds(),
                    latencies,
                    fallbackTarget.targetUrl(),
                    fallbackTarget.category(),
                    "Awaiting first scheduled probe."
            ));
        }

        Instant lastChecked = fallbackTarget.lastCheckedAt() != null ? fallbackTarget.lastCheckedAt() : Instant.now();
        Object rawTime = hash.get("lastCheckedAt");
        if (rawTime != null && !rawTime.toString().isBlank()) {
            try {
                lastChecked = Instant.parse(rawTime.toString());
            } catch (Exception ignored) {
            }
        }

        String statusNote = hash.get("statusNote") != null ? hash.get("statusNote").toString() : null;
        return Optional.of(new PortalSnapshotDto(
                fallbackTarget.portalId(),
                fallbackTarget.portalName(),
                parseStatus(hash.get("status"), fallbackTarget.currentStatus()),
                parseInt(hash.get("latencyMs"), fallbackTarget.lastLatencyMs()),
                parseInt(hash.get("sslDaysLeft"), fallbackTarget.sslDaysLeft()),
                lastChecked,
                fallbackTarget.linkedExamIds(),
                latencies,
                fallbackTarget.targetUrl(),
                fallbackTarget.category(),
                statusNote
        ));
    }

    private static PortalHealthStatus parseStatus(Object raw, PortalHealthStatus fallback) {
        if (raw == null) return fallback;
        try {
            return PortalHealthStatus.valueOf(raw.toString());
        } catch (IllegalArgumentException ex) {
            return fallback;
        }
    }

    private static int parseInt(Object raw, int fallback) {
        if (raw == null) return fallback;
        try {
            return Integer.parseInt(raw.toString());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }
}
