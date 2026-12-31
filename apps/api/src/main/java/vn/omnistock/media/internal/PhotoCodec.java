package vn.omnistock.media.internal;

import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.EnumMap;
import java.util.Map;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import vn.omnistock.error.BusinessException;

/**
 * Vẽ lại ảnh từ điểm ảnh, nên mọi thứ khác trong tệp gốc (vị trí chụp, mã giấu kèm) đều mất. Chỉ
 * gọi bộ giải mã JPEG: không để ImageIO tự đoán loại tệp.
 */
final class PhotoCodec {
  static final int MAX_BYTES = 2 * 1024 * 1024;
  private static final long MAX_PIXELS = 12_000_000;

  private PhotoCodec() {}

  static Map<PhotoSize, byte[]> resize(byte[] jpeg) {
    var original = decode(jpeg);
    var sizes = new EnumMap<PhotoSize, byte[]>(PhotoSize.class);
    for (var size : PhotoSize.values()) {
      sizes.put(size, encode(fit(original, size.longestSide())));
    }
    return sizes;
  }

  private static BufferedImage decode(byte[] jpeg) {
    var reader = ImageIO.getImageReadersByFormatName("jpeg").next();
    try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(jpeg))) {
      reader.setInput(input, true, true);
      // Đọc kích thước trước: vài KB có thể khai là ảnh hàng tỷ điểm.
      if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS) {
        throw BusinessException.invalid("PHOTO_TOO_LARGE", "Ảnh quá lớn, hãy chọn ảnh nhỏ hơn");
      }
      return decodeWhole(reader);
    } catch (IOException | RuntimeException e) {
      if (e instanceof BusinessException refused) {
        throw refused;
      }
      throw unreadable(); // tệp hỏng làm bộ giải mã ném đủ loại lỗi
    } finally {
      reader.dispose();
    }
  }

  /** Tệp bị cắt cụt vẫn giải mã được một nửa, kèm cảnh báo. Không nhận loại này. */
  private static BufferedImage decodeWhole(ImageReader reader) throws IOException {
    var damaged = new boolean[1];
    reader.addIIOReadWarningListener((source, warning) -> damaged[0] = true);
    var image = reader.read(0);
    if (damaged[0]) {
      throw unreadable();
    }
    return image;
  }

  private static BusinessException unreadable() {
    return BusinessException.invalid(
        "PHOTO_UNREADABLE", "Không đọc được ảnh này, hãy chọn ảnh khác");
  }

  /** Thu nhỏ từng nửa một: thu một bước quá nhiều sẽ bỏ sót điểm ảnh và ra răng cưa. */
  private static BufferedImage fit(BufferedImage image, int longestSide) {
    var current = image;
    while (true) {
      int longest = Math.max(current.getWidth(), current.getHeight());
      int next = Math.max(Math.min(longest, longestSide), longest / 2);
      current = draw(current, next, longest);
      if (next <= longestSide) {
        return current;
      }
    }
  }

  private static BufferedImage draw(BufferedImage image, int longest, int from) {
    int width = Math.max(1, Math.toIntExact((long) image.getWidth() * longest / from));
    int height = Math.max(1, Math.toIntExact((long) image.getHeight() * longest / from));
    var drawn = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
    var graphics = drawn.createGraphics();
    graphics.setRenderingHint(
        RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
    graphics.drawImage(image, 0, 0, width, height, null);
    graphics.dispose();
    return drawn;
  }

  private static byte[] encode(BufferedImage image) {
    var bytes = new ByteArrayOutputStream();
    var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
    try (var output = new MemoryCacheImageOutputStream(bytes)) {
      writer.setOutput(output);
      var settings = writer.getDefaultWriteParam();
      settings.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      settings.setCompressionQuality(0.82f);
      writer.write(null, new IIOImage(image, null, null), settings);
    } catch (IOException e) {
      throw new IllegalStateException(e); // ghi vào bộ nhớ
    } finally {
      writer.dispose();
    }
    return bytes.toByteArray();
  }
}
