package in.goping.notif;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class NotificationDispatchApplication {
    public static void main(String[] args) {
        SpringApplication.run(NotificationDispatchApplication.class, args);
    }
}
