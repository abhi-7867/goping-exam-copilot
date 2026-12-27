package in.goping.notif.channel;

import in.goping.events.payload.ExamAlertDispatchPayload;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Web Push adapter interface ready for VAPID key signing in production.
 */
@Component
public class WebPushChannelAdapter implements NotificationChannelAdapter {

    private static final Logger log = LoggerFactory.getLogger(WebPushChannelAdapter.class);
    private final boolean enabled;

    public WebPushChannelAdapter(@Value("${notifications.webpush.enabled:false}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    public String channel() {
        return "WEB_PUSH";
    }

    @Override
    public void send(ExamAlertDispatchPayload alert) {
        if (!enabled) {
            log.info("[WEB_PUSH stub] alertId={} userId={} template={}",
                    alert.alertId(), alert.userId(), alert.templateCode());
            return;
        }
        // Production hook: sign Web Push payload with VAPID private key and POST to subscription endpoint.
        log.info("[WEB_PUSH live] Dispatching alertId={} portal={}", alert.alertId(), alert.portalId());
    }
}
