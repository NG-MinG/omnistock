package vn.omnistock.media.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import vn.omnistock.error.BusinessException;

class PhotoCodecTest {
  static byte[] jpeg(int width, int height, Color color) throws IOException {
    var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
    var graphics = image.createGraphics();
    graphics.setColor(color);
    graphics.fillRect(0, 0, width, height);
    graphics.dispose();
    var bytes = new ByteArrayOutputStream();
    ImageIO.write(image, "jpeg", bytes);
    return bytes.toByteArray();
  }

  /** Chèn khối EXIF ngay sau hai byte mở đầu, như máy ảnh vẫn làm. */
  static byte[] withExif(byte[] jpeg, String secret) {
    var data = ("Exif\0\0" + secret).getBytes(StandardCharsets.US_ASCII);
    var out = new ByteArrayOutputStream();
    out.write(jpeg, 0, 2);
    out.write(0xFF);
    out.write(0xE1);
    out.write((data.length + 2) >> 8);
    out.write((data.length + 2) & 0xFF);
    out.writeBytes(data);
    out.write(jpeg, 2, jpeg.length - 2);
    return out.toByteArray();
  }

  @ParameterizedTest
  @CsvSource({
    "1600, 1200, 320, 240, 1200, 900", // thu nhỏ, giữ tỷ lệ
    "900, 2000, 144, 320, 540, 1200", // ảnh dọc
    "200, 100, 200, 100, 200, 100", // nhỏ sẵn thì không phóng to
    "3000, 2, 320, 1, 1200, 1", // rất dẹt vẫn còn ít nhất một điểm
  })
  void keepsTheShapeWithinEachSize(int w, int h, int sw, int sh, int lw, int lh) throws Exception {
    var sizes = PhotoCodec.resize(jpeg(w, h, Color.RED));
    var small = ImageIO.read(new ByteArrayInputStream(sizes.get(PhotoSize.SMALL)));
    var large = ImageIO.read(new ByteArrayInputStream(sizes.get(PhotoSize.LARGE)));
    assertThat(new int[] {small.getWidth(), small.getHeight()}).containsExactly(sw, sh);
    assertThat(new int[] {large.getWidth(), large.getHeight()}).containsExactly(lw, lh);
    var middle = new Color(large.getRGB(lw / 2, lh / 2));
    assertThat(middle.getRed()).isGreaterThan(230);
    assertThat(middle.getBlue()).isLessThan(30);
  }

  @Test
  void dropsEverythingHiddenInTheOriginal() throws Exception {
    var original = withExif(jpeg(400, 300, Color.GREEN), "GPS 10.7769,106.7009");
    assertThat(new String(original, StandardCharsets.ISO_8859_1)).contains("GPS 10.7769");
    for (var bytes : PhotoCodec.resize(original).values()) {
      assertThat(new String(bytes, StandardCharsets.ISO_8859_1)).doesNotContain("GPS", "Exif");
    }
  }

  @Test
  void refusesWhatIsNotAWholeJpeg() throws Exception {
    var png = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB), "png", png);
    var whole = jpeg(800, 600, Color.BLUE);
    refused(png.toByteArray(), "PHOTO_UNREADABLE");
    refused("<svg onload='alert(1)'/>".getBytes(StandardCharsets.UTF_8), "PHOTO_UNREADABLE");
    refused(new byte[0], "PHOTO_UNREADABLE");
    refused(Arrays.copyOf(whole, whole.length / 2), "PHOTO_UNREADABLE");
  }

  /** Sửa số trong đầu tệp thành 65.000 × 65.000: giải mã thật sẽ cần hơn 12 GB. */
  @Test
  void refusesAHugeImageWithoutDecodingIt() throws Exception {
    var bomb = jpeg(16, 16, Color.BLACK);
    for (int i = 0; i < bomb.length - 9; i++) {
      if ((bomb[i] & 0xFF) == 0xFF && (bomb[i + 1] & 0xFF) == 0xC0) {
        Arrays.fill(bomb, i + 5, i + 9, (byte) 0xFD);
      }
    }
    refused(bomb, "PHOTO_TOO_LARGE");
  }

  private static void refused(byte[] file, String code) {
    assertThatThrownBy(() -> PhotoCodec.resize(file))
        .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.code()).isEqualTo(code));
  }
}
