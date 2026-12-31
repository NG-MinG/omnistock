package vn.omnistock.webshop.internal;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.TenantContext;
import vn.omnistock.webshop.internal.WebShop.Place;

/**
 * Phiếu báo phí: chuỗi có chữ ký, không lưu ở database. Cửa hàng, cửa hàng, máy của khách và vị trí
 * cửa hàng được trộn vào chữ ký, nên đổi một trong số đó là phiếu hết dùng được.
 */
@Component
class DeliveryQuotes {
  static final Duration KEPT = Duration.ofMinutes(30);

  private static final String ALGORITHM = "HmacSHA256";
  private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();

  /** {@code metres} và {@code label} trống khi bản đồ không đo được. */
  record Quote(@Nullable String label, @Nullable Integer metres, Instant expiresAt) {
    boolean measured() {
      return metres != null;
    }
  }

  private final SecretKeySpec key;

  DeliveryQuotes(MapProperties properties) {
    // Không có khóa bản đồ thì không đo được gì, nhưng vẫn phải ký được phiếu "chưa đo được".
    var secret =
        properties.ready()
            ? properties.quoteSecret()
            : PublicCode.newSecret() + PublicCode.newSecret();
    key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM);
  }

  String sign(Quote quote, UUID storeId, String deviceHash, Place origin) {
    var body =
        String.join(
            "\n",
            String.valueOf(quote.expiresAt().getEpochSecond()),
            quote.metres() == null ? "" : quote.metres().toString(),
            quote.label() == null ? "" : quote.label());
    var payload = ENCODER.encodeToString(body.getBytes(StandardCharsets.UTF_8));
    return payload + "." + ENCODER.encodeToString(mac(payload, storeId, deviceHash, origin));
  }

  /** Trống: bị sửa, của nơi khác, máy khác, hoặc quá hạn. */
  Optional<Quote> read(
      String token, UUID storeId, String deviceHash, @Nullable Place origin, Instant now) {
    int dot = token.indexOf('.');
    if (dot < 0 || origin == null) {
      return Optional.empty();
    }
    var payload = token.substring(0, dot);
    var expected = ENCODER.encodeToString(mac(payload, storeId, deviceHash, origin));
    if (!MessageDigest.isEqual(bytes(expected), bytes(token.substring(dot + 1)))) {
      return Optional.empty();
    }
    return open(payload).filter(q -> q.expiresAt().isAfter(now));
  }

  /**
   * Địa chỉ ghi trong phiếu, <b>chưa kiểm chữ ký</b>: chỉ để nhận ra lần gửi lại của một đơn đã có.
   */
  static @Nullable String labelOf(String token) {
    int dot = token.indexOf('.');
    return dot < 0 ? null : open(token.substring(0, dot)).map(Quote::label).orElse(null);
  }

  private static Optional<Quote> open(String payload) {
    try {
      var parts =
          new String(Base64.getUrlDecoder().decode(payload), StandardCharsets.UTF_8).split("\n", 3);
      if (parts.length != 3) {
        return Optional.empty();
      }
      return Optional.of(
          new Quote(
              parts[2].isEmpty() ? null : parts[2],
              parts[1].isEmpty() ? null : Integer.valueOf(parts[1]),
              Instant.ofEpochSecond(Long.parseLong(parts[0]))));
    } catch (RuntimeException e) { // khách gửi chuỗi bất kỳ
      return Optional.empty();
    }
  }

  private byte[] mac(String payload, UUID storeId, String deviceHash, Place origin) {
    var signed =
        String.join(
            "\n",
            TenantContext.current().orElseThrow().toString(),
            storeId.toString(),
            deviceHash,
            origin.latitude() + "," + origin.longitude(),
            payload);
    try {
      var mac = Mac.getInstance(ALGORITHM);
      mac.init(key);
      return mac.doFinal(bytes(signed));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e); // JDK nào cũng có HmacSHA256
    }
  }

  private static byte[] bytes(String text) {
    return text.getBytes(StandardCharsets.UTF_8);
  }
}
