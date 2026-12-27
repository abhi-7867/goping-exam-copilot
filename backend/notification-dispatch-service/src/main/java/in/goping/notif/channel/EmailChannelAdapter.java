package in.goping.notif.channel;

import in.goping.events.payload.ExamAlertDispatchPayload;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Email channel adapter wired to Mailpit SMTP locally (no credentials required in dev).
 */
@Component
public class EmailChannelAdapter implements NotificationChannelAdapter {

    private final JavaMailSender mailSender;
    private final String fromEmail;

    public EmailChannelAdapter(
            JavaMailSender mailSender,
            @Value("${notifications.from-email:alerts@goping.local}") String fromEmail
    ) {
        this.mailSender = mailSender;
        this.fromEmail = fromEmail;
    }

    @Override
    public String channel() {
        return "EMAIL";
    }

    @Override
    public void send(ExamAlertDispatchPayload alert) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(fromEmail);
        msg.setTo(alert.userId() + "@goping.local");
        msg.setSubject("[GoPing Alert] " + alert.templateCode() + " — " + alert.portalId());
        msg.setText("Portal update: " + alert.variables() + "\nExam: " + alert.examId());
        mailSender.send(msg);
    }
}
