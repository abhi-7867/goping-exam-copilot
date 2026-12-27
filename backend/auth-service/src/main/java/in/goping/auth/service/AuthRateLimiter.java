package in.goping.auth.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Defense-in-depth rate limiter for login and password reset endpoints.
 * Uses Redis atomic counters when available and falls back safely to a bounded in-memory window.
 */
@Component
public class AuthRateLimiter {

    private record WindowCounter(AtomicInteger count, Instant expiresAt) {
    }

    private final StringRedisTemplate redis;
    private final int loginMaxAttempts;
    private final Duration loginWindow;
    private final int resetMaxAttempts;
    private final Duration resetWindow;
    private final ConcurrentHashMap<String, WindowCounter> localFallback = new ConcurrentHashMap<>();

    public AuthRateLimiter(
            StringRedisTemplate redis,
            @Value("${security.rate-limit.login-max-attempts:10}") int loginMaxAttempts,
            @Value("${security.rate-limit.login-window-seconds:300}") long loginWindowSeconds,
            @Value("${security.rate-limit.reset-max-attempts:5}") int resetMaxAttempts,
            @Value("${security.rate-limit.reset-window-seconds:900}") long resetWindowSeconds
    ) {
        this.redis = redis;
        this.loginMaxAttempts = loginMaxAttempts;
        this.loginWindow = Duration.ofSeconds(loginWindowSeconds);
        this.resetMaxAttempts = resetMaxAttempts;
        this.resetWindow = Duration.ofSeconds(resetWindowSeconds);
    }

    public void checkLoginAllowed(String key) {
        checkLimit("rl:login:" + normalize(key), loginMaxAttempts, loginWindow,
                "Too many login attempts. Please wait a few minutes and try again.");
    }

    public void resetLoginAttempts(String key) {
        String fullKey = "rl:login:" + normalize(key);
        localFallback.remove(fullKey);
        try {
            redis.delete(fullKey);
        } catch (Exception ignored) {
        }
    }

    public void checkResetAllowed(String key) {
        checkLimit("rl:reset:" + normalize(key), resetMaxAttempts, resetWindow,
                "Too many password reset requests. Please try again later.");
    }

    private void checkLimit(String key, int maxAttempts, Duration window, String message) {
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redis.expire(key, window);
            }
            if (count != null && count > maxAttempts) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, message);
            }
            return;
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ignored) {
            // Redis unavailable — enforce in-memory sliding window locally.
        }

        Instant now = Instant.now();
        WindowCounter entry = localFallback.compute(key, (k, existing) -> {
            if (existing == null || existing.expiresAt().isBefore(now)) {
                return new WindowCounter(new AtomicInteger(1), now.plus(window));
            }
            existing.count().incrementAndGet();
            return existing;
        });

        if (entry != null && entry.count().get() > maxAttempts) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, message);
        }
    }

    private static String normalize(String key) {
        return key == null ? "unknown" : key.trim().toLowerCase();
    }
}
