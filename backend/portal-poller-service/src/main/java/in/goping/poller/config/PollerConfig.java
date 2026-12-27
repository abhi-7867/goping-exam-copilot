package in.goping.poller.config;

import in.goping.poller.service.PortalHysteresisStateMachine;
import io.netty.channel.ChannelOption;
import io.netty.handler.timeout.ReadTimeoutHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

@Configuration
public class PollerConfig {

    @Bean
    public WebClient portalProbeWebClient(PollerProperties props) {
        HttpClient httpClient = HttpClient.create()
                .followRedirect(true)
                .option(ChannelOption.CONNECT_TIMEOUT_MILLIS, props.connectTimeoutMs())
                .responseTimeout(Duration.ofMillis(props.readTimeoutMs()))
                .doOnConnected(conn -> conn.addHandlerLast(
                        new ReadTimeoutHandler(props.readTimeoutMs(), TimeUnit.MILLISECONDS)));

        return WebClient.builder()
                .clientConnector(new ReactorClientHttpConnector(httpClient))
                .defaultHeader("User-Agent", "GoPing-HealthProbe/1.0 (+unofficial-monitor)")
                .build();
    }

    @Bean
    public PortalHysteresisStateMachine hysteresisStateMachine(PollerProperties props) {
        return new PortalHysteresisStateMachine(
                props.degradedLatencyMs(),
                props.failureThreshold(),
                props.recoveryThreshold(),
                props.stabilizeThreshold()
        );
    }
}
