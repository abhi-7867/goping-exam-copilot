package in.goping.doc.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.stereotype.Component;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.metadata.IIOMetadata;
import javax.imageio.metadata.IIOMetadataNode;
import javax.imageio.stream.ImageOutputStream;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * Pure image & PDF auto-fixer:
 * - Center-crops (or white-pads for signatures) without stretching/distortion.
 * - Writes explicit JFIF DPI header metadata.
 * - Binary-searches JPEG compression quality from 0.92 down to 0.35 to hit target [minKb, maxKb].
 * - Validates PDFs via Apache PDFBox.
 */
@Component
public class ImageAutoFixProcessor {

    public static final float MAX_JPEG_QUALITY = 0.92f;
    public static final float MIN_JPEG_QUALITY = 0.35f;

    public record TargetSpec(int width, int height, int minKb, int maxKb, int dpi, boolean padWhite) {
    }

    public record ProcessedOutput(
            byte[] bytes,
            int beforeWidth,
            int beforeHeight,
            int afterWidth,
            int afterHeight,
            int dpi,
            int afterKb,
            float chosenQuality
    ) {
    }

    public ProcessedOutput fixImageToTargetSpec(byte[] rawBytes, TargetSpec spec) throws IOException {
        BufferedImage source = ImageIO.read(new ByteArrayInputStream(rawBytes));
        if (source == null) {
            throw new IllegalArgumentException("File bytes could not be decoded as a valid image.");
        }

        int beforeW = source.getWidth();
        int beforeH = source.getHeight();

        BufferedImage canvas = new BufferedImage(spec.width(), spec.height(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = canvas.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, spec.width(), spec.height());

            if (spec.padWhite()) {
                // Fit-inside with white padding (ideal for signatures so strokes are never cropped).
                double scale = Math.min((double) spec.width() / beforeW, (double) spec.height() / beforeH);
                int drawW = Math.max(1, (int) Math.round(beforeW * scale));
                int drawH = Math.max(1, (int) Math.round(beforeH * scale));
                int dx = (spec.width() - drawW) / 2;
                int dy = (spec.height() - drawH) / 2;
                g.drawImage(source, dx, dy, drawW, drawH, null);
            } else {
                // Center-crop preserving exact target aspect ratio (ideal for passport photos).
                double srcAspect = (double) beforeW / beforeH;
                double dstAspect = (double) spec.width() / spec.height();
                int sx = 0, sy = 0, sw = beforeW, sh = beforeH;
                if (srcAspect > dstAspect) {
                    sw = Math.max(1, (int) Math.round(beforeH * dstAspect));
                    sx = (beforeW - sw) / 2;
                } else {
                    sh = Math.max(1, (int) Math.round(beforeW / dstAspect));
                    sy = (beforeH - sh) / 2;
                }
                g.drawImage(source, 0, 0, spec.width(), spec.height(), sx, sy, sx + sw, sy + sh, null);
            }
        } finally {
            g.dispose();
        }

        return compressWithBinarySearch(canvas, beforeW, beforeH, spec);
    }

    /**
     * Binary-searches JPEG quality in [{@link #MIN_JPEG_QUALITY}, {@link #MAX_JPEG_QUALITY}]
     * so output lands inside {@code [spec.minKb, spec.maxKb]} while maximizing visual quality.
     */
    public ProcessedOutput compressWithBinarySearch(
            BufferedImage image,
            int beforeW,
            int beforeH,
            TargetSpec spec
    ) throws IOException {
        float low = MIN_JPEG_QUALITY;
        float high = MAX_JPEG_QUALITY;
        int minBytes = spec.minKb() * 1024;
        int maxBytes = spec.maxKb() * 1024;

        byte[] bestBytes = encodeJpegWithDpi(image, high, spec.dpi());
        float bestQuality = high;

        // If highest quality is already <= maxBytes, keep the crispest image.
        if (bestBytes.length > maxBytes) {
            byte[] lowestBytes = encodeJpegWithDpi(image, low, spec.dpi());
            bestBytes = lowestBytes;
            bestQuality = low;

            for (int iter = 0; iter < 8; iter++) {
                float mid = (low + high) / 2.0f;
                byte[] candidate = encodeJpegWithDpi(image, mid, spec.dpi());

                if (candidate.length <= maxBytes) {
                    bestBytes = candidate;
                    bestQuality = mid;
                    if (candidate.length >= minBytes) {
                        // Prefer highest quality still inside [minKb, maxKb]
                        low = mid;
                    } else {
                        low = mid;
                    }
                } else {
                    high = mid;
                }
            }
        }

        int afterKb = Math.max(1, (int) Math.round(bestBytes.length / 1024.0));
        return new ProcessedOutput(
                bestBytes, beforeW, beforeH, image.getWidth(), image.getHeight(), spec.dpi(), afterKb, bestQuality);
    }

    private byte[] encodeJpegWithDpi(BufferedImage image, float quality, int dpi) throws IOException {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            throw new IllegalStateException("No JPEG ImageWriter available.");
        }

        ImageWriter writer = writers.next();
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
            writer.setOutput(ios);

            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(Math.max(MIN_JPEG_QUALITY, Math.min(MAX_JPEG_QUALITY, quality)));

            // Write explicit JFIF DPI density metadata header (resUnits=1 => dots per inch).
            ImageTypeSpecifier typeSpec = ImageTypeSpecifier.createFromBufferedImageType(BufferedImage.TYPE_INT_RGB);
            IIOMetadata metadata = writer.getDefaultImageMetadata(typeSpec, param);
            if (metadata != null && !metadata.isReadOnly() && metadata.isStandardMetadataFormatSupported()) {
                IIOMetadataNode root = (IIOMetadataNode) metadata.getAsTree("javax_imageio_jpeg_image_1.0");
                IIOMetadataNode app0 = (IIOMetadataNode) root
                        .getElementsByTagName("app0JFIF").item(0);
                if (app0 != null) {
                    app0.setAttribute("resUnits", "1");
                    app0.setAttribute("Xdensity", String.valueOf(dpi));
                    app0.setAttribute("Ydensity", String.valueOf(dpi));
                    metadata.setFromTree("javax_imageio_jpeg_image_1.0", root);
                }
            }

            writer.write(null, new IIOImage(image, null, metadata), param);
            ios.flush();
            return baos.toByteArray();
        } finally {
            writer.dispose();
        }
    }

    public int validatePdfAndCountPages(byte[] pdfBytes) throws IOException {
        try (PDDocument document = Loader.loadPDF(pdfBytes)) {
            if (document.isEncrypted()) {
                throw new IllegalArgumentException("Password-protected PDFs are not allowed.");
            }
            int pages = document.getNumberOfPages();
            if (pages <= 0 || pages > 20) {
                throw new IllegalArgumentException("PDF must contain between 1 and 20 pages.");
            }
            return pages;
        }
    }
}
