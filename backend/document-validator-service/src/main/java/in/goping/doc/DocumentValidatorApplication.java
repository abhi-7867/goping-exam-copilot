package in.goping.doc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class DocumentValidatorApplication {
    public static void main(String[] args) {
        SpringApplication.run(DocumentValidatorApplication.class, args);
    }
}
