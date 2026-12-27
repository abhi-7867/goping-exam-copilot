package in.goping.doc.service;

import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Inspects true file magic bytes rather than trusting client-supplied filename extensions
 * or Content-Type headers.
 */
@Component
public class MagicByteInspector {

    public enum DetectedType {
        JPEG("image/jpeg"),
        PNG("image/png"),
        PDF("application/pdf");

        private final String mimeType;

        DetectedType(String mimeType) {
            this.mimeType = mimeType;
        }

        public String mimeType() {
            return mimeType;
        }
    }

    public Optional<DetectedType> detect(byte[] data) {
        if (data == null || data.length < 4) {
            return Optional.empty();
        }

        // JPEG: FF D8 FF
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            return Optional.of(DetectedType.JPEG);
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (data.length >= 8
                && (data[0] & 0xFF) == 0x89
                && data[1] == 0x50
                && data[2] == 0x4E
                && data[3] == 0x47
                && data[4] == 0x0D
                && data[5] == 0x0A
                && data[6] == 0x1A
                && data[7] == 0x0A) {
            return Optional.of(DetectedType.PNG);
        }

        // PDF: %PDF (25 50 44 46)
        if (data[0] == 0x25 && data[1] == 0x50 && data[2] == 0x44 && data[3] == 0x46) {
            return Optional.of(DetectedType.PDF);
        }

        return Optional.empty();
    }
}
