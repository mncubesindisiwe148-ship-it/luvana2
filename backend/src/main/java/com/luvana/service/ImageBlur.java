package com.luvana.service;

import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;

/**
 * Turns a photo into soft colour blobs. Done on the server so that nobody can get the sharp picture by opening
 * the image address: the colours, hair and mood stay, the face does not.
 */
public final class ImageBlur {

    private static final int TINY_WIDTH = 9;
    private static final int OUT_WIDTH = 360;

    private ImageBlur() {
    }

    public static byte[] blur(byte[] original) {
        BufferedImage src = null;
        try {
            src = ImageIO.read(new ByteArrayInputStream(original));
        } catch (Exception ignored) {
            // fall through to the plain placeholder
        }
        if (src == null) {
            return placeholder();
        }
        int tinyW = TINY_WIDTH;
        int tinyH = Math.max(1, Math.round(tinyW * (float) src.getHeight() / src.getWidth()));
        BufferedImage tiny = scale(src, tinyW, tinyH, false);
        int outH = Math.max(1, Math.round(OUT_WIDTH * (float) src.getHeight() / src.getWidth()));
        BufferedImage out = scale(tiny, OUT_WIDTH, outH, true);
        return jpeg(out);
    }

    private static BufferedImage scale(BufferedImage src, int w, int h, boolean smooth) {
        BufferedImage dst = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        var g = dst.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                smooth ? RenderingHints.VALUE_INTERPOLATION_BICUBIC : RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setColor(java.awt.Color.WHITE);
        g.fillRect(0, 0, w, h);
        // Shrinking in steps keeps the average colour of each area instead of skipping pixels.
        BufferedImage cur = src;
        if (!smooth) {
            while (cur.getWidth() / 2 > w && cur.getHeight() / 2 > h) {
                BufferedImage half = new BufferedImage(cur.getWidth() / 2, cur.getHeight() / 2, BufferedImage.TYPE_INT_RGB);
                var hg = half.createGraphics();
                hg.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                hg.drawImage(cur, 0, 0, half.getWidth(), half.getHeight(), null);
                hg.dispose();
                cur = half;
            }
        }
        g.drawImage(cur, 0, 0, w, h, null);
        g.dispose();
        return dst;
    }

    private static byte[] placeholder() {
        BufferedImage img = new BufferedImage(OUT_WIDTH, OUT_WIDTH * 5 / 4, BufferedImage.TYPE_INT_RGB);
        var g = img.createGraphics();
        g.setPaint(new java.awt.GradientPaint(0, 0, new java.awt.Color(0x1d4f91), img.getWidth(), img.getHeight(),
                new java.awt.Color(0x7cc0ff)));
        g.fillRect(0, 0, img.getWidth(), img.getHeight());
        g.dispose();
        return jpeg(img);
    }

    private static byte[] jpeg(BufferedImage img) {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            ImageIO.write(img, "jpg", bos);
            return bos.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
