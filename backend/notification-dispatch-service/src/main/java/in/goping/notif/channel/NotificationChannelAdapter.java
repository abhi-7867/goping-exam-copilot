package in.goping.notif.channel;

import in.goping.events.payload.ExamAlertDispatchPayload;

public interface NotificationChannelAdapter {
    String channel();
    void send(ExamAlertDispatchPayload alert);
}
