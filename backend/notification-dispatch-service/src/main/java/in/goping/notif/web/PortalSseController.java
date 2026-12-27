package in.goping.notif.web;

import in.goping.notif.sse.PortalSseBroadcaster;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/stream")
public class PortalSseController {

    private final PortalSseBroadcaster broadcaster;

    public PortalSseController(PortalSseBroadcaster broadcaster) {
        this.broadcaster = broadcaster;
    }

    @GetMapping(value = "/portals", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamPortalHealth() {
        return broadcaster.registerClient();
    }
}
