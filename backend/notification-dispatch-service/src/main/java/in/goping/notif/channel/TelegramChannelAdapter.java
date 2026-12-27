package in.goping.notif.channel;

import in.goping.events.payload.ExamAlertDispatchPayload;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Env-gated Telegram Bot adapter stub ready for Bot API HTTP calls when enabled.
 */
@Component
public class TelegramChannelAdapter implements NotificationChannelAdapter {

    private static final Logger log = LoggerFactory.getLogger(TelegramChannelAdapter.class);
    private final boolean enabled;

    public TelegramChannelAdapter(@Value("${notifications.telegram.enabled:false}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    public String channel() {
        return "TELEGRAM";
    }

    @Override
    public void send(ExamAlertDispatchPayload alert) {
        if (!enabled) {
            log.info("[TELEGRAM stub] alertId={} userId={} template={}",
                    alert.alertId(), alert.userId(), alert.templateCode());
            return;
        }
        // Production hook: POST https://api.telegram.org/bot{token}/sendMessage
        log.info("[TELEGRAM live] Dispatching alertId={} portal={}", alert.alertId(), alert.portalId());
    }
}
