package in.goping.notif.sse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Multi-pod synchronized SSE broadcaster backed by Redis Pub/Sub channel {@code portal:sse:broadcast}.
 * Sends periodic heartbeat comments to prevent proxy/CDN idle timeouts and prunes dead emitters safely.
 */
@Component
public class PortalSseBroadcaster implements MessageListener {

    private static final Logger log = LoggerFactory.getLogger(PortalSseBroadcaster.class);
    private static final long EMITTER_TIMEOUT_MS = 30 * 60 * 1000L; // 30 minutes

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter registerClient() {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        emitters.add(emitter);

        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> {
            emitters.remove(emitter);
            emitter.complete();
        });
        emitter.onError(ex -> emitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event().comment("connected"));
        } catch (IOException ex) {
            emitters.remove(emitter);
        }

        return emitter;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        String jsonPayload = new String(message.getBody(), StandardCharsets.UTF_8);
        broadcastEvent("portal-health", jsonPayload);
    }

    public void broadcastEvent(String eventName, String jsonData) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(jsonData));
            } catch (IOException | IllegalStateException ex) {
                emitters.remove(emitter);
            }
        }
    }

    @Scheduled(fixedDelay = 20_000)
    public void sendHeartbeatComments() {
        if (emitters.isEmpty()) return;
        int removed = 0;
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().comment("heartbeat"));
            } catch (IOException | IllegalStateException ex) {
                emitters.remove(emitter);
                removed++;
            }
        }
        if (removed > 0) {
            log.debug("Cleaned up {} dead SSE emitters.", removed);
        }
    }

    public int activeClientCount() {
        return emitters.size();
    }
}
