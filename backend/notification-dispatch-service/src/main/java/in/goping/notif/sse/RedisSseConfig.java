package in.goping.notif.sse;

import in.goping.events.EventTopics;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

@Configuration
public class RedisSseConfig {

    @Bean
    public RedisMessageListenerContainer redisSseListenerContainer(
            RedisConnectionFactory connectionFactory,
            PortalSseBroadcaster broadcaster
    ) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(broadcaster, new ChannelTopic(EventTopics.PORTAL_SSE_REDIS_CHANNEL));
        return container;
    }
}
