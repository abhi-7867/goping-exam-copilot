package in.goping.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Global security filter executed before routing & rate limiting:
 * 1. Always strips client-supplied identity headers (X-User-Id, X-User-Role, X-User-Email, X-Token-Jti).
 * 2. Allows public paths without JWT.
 * 3. On protected paths, verifies HMAC JWT signature + expiry, checks Redis {@code jwt:blacklist:{jti}},
 *    and injects trusted downstream identity headers.
 */
@Component
public class JwtAuthGlobalFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthGlobalFilter.class);

    public static final String HEADER_USER_ID = "X-User-Id";
    public static final String HEADER_USER_ROLE = "X-User-Role";
    public static final String HEADER_USER_EMAIL = "X-User-Email";
    public static final String HEADER_TOKEN_JTI = "X-Token-Jti";
    private static final String BLACKLIST_KEY_PREFIX = "jwt:blacklist:";

    private static final List<String> PUBLIC_PREFIXES = List.of(
            "/api/v1/auth/register",
            "/api/v1/auth/login",
            "/api/v1/auth/refresh",
            "/api/v1/auth/logout",
            "/api/v1/auth/verify-email",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/stream/portals",
            "/actuator/health",
            "/actuator/prometheus"
    );

    private final SecretKey signingKey;
    private final String expectedIssuer;
    private final ReactiveStringRedisTemplate redisTemplate;

    public JwtAuthGlobalFilter(
            @Value("${security.jwt.secret}") String secret,
            @Value("${security.jwt.issuer}") String expectedIssuer,
            ReactiveStringRedisTemplate redisTemplate
    ) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("JWT_SECRET must be at least 32 bytes for HS256.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expectedIssuer = expectedIssuer;
        this.redisTemplate = redisTemplate;
    }

    @Override
    public int getOrder() {
        // Execute ahead of Redis RequestRateLimiter so authenticated buckets resolve by verified X-User-Id.
        return -100;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        // Step 1: ALWAYS strip inbound spoofable identity headers before anything else.
        ServerHttpRequest sanitizedRequest = exchange.getRequest().mutate()
                .headers(headers -> {
                    headers.remove(HEADER_USER_ID);
                    headers.remove(HEADER_USER_ROLE);
                    headers.remove(HEADER_USER_EMAIL);
                    headers.remove(HEADER_TOKEN_JTI);
                })
                .build();

        ServerWebExchange sanitizedExchange = exchange.mutate().request(sanitizedRequest).build();

        // Allow CORS preflight requests immediately.
        if (HttpMethod.OPTIONS.equals(sanitizedRequest.getMethod())) {
            return chain.filter(sanitizedExchange);
        }

        String path = sanitizedRequest.getURI().getPath();
        if (isPublicPath(sanitizedRequest.getMethod(), path)) {
            return chain.filter(sanitizedExchange);
        }

        String authHeader = sanitizedRequest.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return writeJsonError(sanitizedExchange, HttpStatus.UNAUTHORIZED, "MISSING_TOKEN",
                    "Missing or malformed Authorization Bearer token.");
        }

        String token = authHeader.substring(7).trim();
        Claims claims;
        try {
            claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .requireIssuer(expectedIssuer)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (JwtException | IllegalArgumentException ex) {
            log.debug("Rejected invalid JWT on {}: {}", path, ex.getMessage());
            return writeJsonError(sanitizedExchange, HttpStatus.UNAUTHORIZED, "INVALID_TOKEN",
                    "Access token is invalid or expired.");
        }

        String jti = claims.getId();
        String userId = claims.getSubject();
        String role = claims.get("role", String.class);
        String email = claims.get("email", String.class);

        if (jti == null || jti.isBlank() || userId == null || userId.isBlank() || role == null) {
            return writeJsonError(sanitizedExchange, HttpStatus.UNAUTHORIZED, "INVALID_CLAIMS",
                    "Access token is missing required claims.");
        }

        if (path.startsWith("/api/v1/admin/") && !"ADMIN".equals(role)) {
            return writeJsonError(sanitizedExchange, HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Administrator role required.");
        }

        String blacklistKey = BLACKLIST_KEY_PREFIX + jti;
        return redisTemplate.hasKey(blacklistKey)
                .defaultIfEmpty(false)
                .flatMap(isBlacklisted -> {
                    if (Boolean.TRUE.equals(isBlacklisted)) {
                        return writeJsonError(sanitizedExchange, HttpStatus.UNAUTHORIZED,
                                "TOKEN_REVOKED", "Access token has been revoked.");
                    }

                    ServerHttpRequest verifiedRequest = sanitizedRequest.mutate()
                            .header(HEADER_USER_ID, userId)
                            .header(HEADER_USER_ROLE, role)
                            .header(HEADER_USER_EMAIL, email != null ? email : "")
                            .header(HEADER_TOKEN_JTI, jti)
                            .build();

                    return chain.filter(sanitizedExchange.mutate().request(verifiedRequest).build());
                })
                .onErrorResume(ex -> {
                    log.error("Redis blacklist check failed on {}: {}", path, ex.getMessage());
                    return writeJsonError(sanitizedExchange, HttpStatus.SERVICE_UNAVAILABLE,
                            "AUTH_STORE_UNAVAILABLE", "Unable to verify token revocation state.");
                });
    }

    private boolean isPublicPath(HttpMethod method, String path) {
        for (String prefix : PUBLIC_PREFIXES) {
            if (path.equals(prefix) || path.startsWith(prefix + "/")) {
                return true;
            }
        }
        // Public read-only portal & exam discovery endpoints
        if (HttpMethod.GET.equals(method)) {
            return path.equals("/api/v1/portals")
                    || path.startsWith("/api/v1/portals/")
                    || path.equals("/api/v1/exams")
                    || path.startsWith("/api/v1/exams/");
        }
        return false;
    }

    private Mono<Void> writeJsonError(
            ServerWebExchange exchange,
            HttpStatus status,
            String code,
            String message
    ) {
        var response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = "{\"code\":\"" + code + "\",\"message\":\"" + message + "\"}";
        DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }
}
