package in.goping.gateway.config;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.util.Optional;

@Configuration
public class GatewayConfig {

    /**
     * Resolves rate-limit bucket key from verified user identity (if injected by JwtAuthGlobalFilter)
     * or falls back to client IP address (respecting X-Forwarded-For when behind a proxy).
     */
    @Bean
    @Primary
    public KeyResolver userOrIpKeyResolver() {
        return exchange -> {
            String verifiedUserId = exchange.getRequest().getHeaders().getFirst("X-User-Id");
            if (verifiedUserId != null && !verifiedUserId.isBlank()) {
                return Mono.just("user:" + verifiedUserId);
            }

            String forwardedFor = exchange.getRequest().getHeaders().getFirst("X-Forwarded-For");
            if (forwardedFor != null && !forwardedFor.isBlank()) {
                String firstIp = forwardedFor.split(",")[0].trim();
                if (!firstIp.isEmpty()) {
                    return Mono.just("ip:" + firstIp);
                }
            }

            String remoteIp = Optional.ofNullable(exchange.getRequest().getRemoteAddress())
                    .map(InetSocketAddress::getAddress)
                    .map(addr -> addr.getHostAddress())
                    .orElse("unknown");
            return Mono.just("ip:" + remoteIp);
        };
    }
}
