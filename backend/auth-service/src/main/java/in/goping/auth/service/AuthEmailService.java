package in.goping.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Dispatches transactional auth emails (email verification & password reset) via SMTP / Mailpit.
 * Never logs raw tokens or secret links.
 */
@Service
public class AuthEmailService {

    private static final Logger log = LoggerFactory.getLogger(AuthEmailService.class);

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final String frontendBaseUrl;

    public AuthEmailService(
            JavaMailSender mailSender,
            @Value("${security.mail.from:no-reply@goping.local}") String fromAddress,
            @Value("${security.mail.frontend-base-url:http://localhost:3000}") String frontendBaseUrl
    ) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
    }

    public void sendEmailVerification(String toEmail, String fullName, String rawToken) {
        String encoded = URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String link = frontendBaseUrl + "/verify-email?token=" + encoded;

        String body = """
                Hi %s,

                Please verify your email address for your GoPing account using the link below:
                %s

                This single-use link expires in 24 hours. If you did not create this account, you can safely ignore this email.
                """.formatted(fullName, link);

        sendSafely(toEmail, "Verify your GoPing email address", body);
    }

    public void sendPasswordReset(String toEmail, String fullName, String rawToken, long ttlMinutes) {
        String encoded = URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String link = frontendBaseUrl + "/reset-password?token=" + encoded;

        String body = """
                Hi %s,

                We received a request to reset your GoPing password. Use the single-use link below:
                %s

                This link expires in %d minutes. If you did not request a reset, ignore this email—your account remains secure.
                """.formatted(fullName, link, ttlMinutes);

        sendSafely(toEmail, "Reset your GoPing password", body);
    }

    private void sendSafely(String to, String subject, String body) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception ex) {
            // Do not include token or link in logs.
            log.warn("Failed sending auth email with subject '{}': {}", subject, ex.getClass().getSimpleName());
        }
    }
}
