package in.goping.doc.service;

import in.goping.doc.service.ImageAutoFixProcessor.ProcessedOutput;
import in.goping.doc.service.ImageAutoFixProcessor.TargetSpec;
import in.goping.doc.service.MagicByteInspector.DetectedType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;

class DocumentValidatorProcessorTest {

    private final MagicByteInspector inspector = new MagicByteInspector();
    private final ImageAutoFixProcessor processor = new ImageAutoFixProcessor();

    @Test
    @DisplayName("Detects genuine JPEG, PNG, and PDF magic bytes and rejects spoofed files")
    void shouldInspectTrueMagicBytes() {
        byte[] jpegHeader = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        byte[] pngHeader = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00};
        byte[] pdfHeader = "%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII);
        byte[] spoofedText = "MZ\u0090\u0000not-a-jpeg".getBytes(StandardCharsets.ISO_8859_1);

        assertThat(inspector.detect(jpegHeader)).contains(DetectedType.JPEG);
        assertThat(inspector.detect(pngHeader)).contains(DetectedType.PNG);
        assertThat(inspector.detect(pdfHeader)).contains(DetectedType.PDF);
        assertThat(inspector.detect(spoofedText)).isEmpty();
        assertThat(inspector.detect(new byte[]{0x01, 0x02})).isEmpty();
    }

    @Test
    @DisplayName("Binary-search JPEG compressor scales without distortion and lands under target maxKb")
    void shouldCompressImageIntoTargetSizeWindow() throws IOException {
        // Generate high-entropy synthetic image so uncompressed JPEG exceeds target maxKb.
        int srcW = 900;
        int srcH = 1100;
        BufferedImage noisy = new BufferedImage(srcW, srcH, BufferedImage.TYPE_INT_RGB);
        Random rng = new Random(42L);
        for (int y = 0; y < srcH; y++) {
            for (int x = 0; x < srcW; x++) {
                noisy.setRGB(x, y, new Color(rng.nextInt(256), rng.nextInt(256), rng.nextInt(256)).getRGB());
            }
        }

        ByteArrayOutputStream rawOut = new ByteArrayOutputStream();
        ImageIO.write(noisy, "png", rawOut);
        byte[] rawPng = rawOut.toByteArray();

        TargetSpec spec = new TargetSpec(200, 230, 10, 35, 200, false);
        ProcessedOutput result = processor.fixImageToTargetSpec(rawPng, spec);

        assertThat(result.afterWidth()).isEqualTo(200);
        assertThat(result.afterHeight()).isEqualTo(230);
        assertThat(result.dpi()).isEqualTo(200);
        assertThat(result.afterKb()).isLessThanOrEqualTo(35);
        assertThat(result.bytes().length).isGreaterThan(0);
        assertThat(inspector.detect(result.bytes())).contains(DetectedType.JPEG);
    }
}
