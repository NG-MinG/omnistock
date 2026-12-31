package vn.omnistock.tenancy;

import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

/**
 * Mã cho người không đăng nhập, ví dụ mã trang đặt hàng: 16 byte mã cửa hàng, để biết mở phạm vi dữ
 * liệu nào, rồi 16 byte ngẫu nhiên quyết định tất cả.
 */
public record PublicCode(UUID tenantId, String secret) {
  private static final SecureRandom RANDOM = new SecureRandom();
  private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
  private static final int UUID_BYTES = 16;
  private static final int SECRET_BYTES = 16;

  public static String newSecret() {
    var bytes = new byte[SECRET_BYTES];
    RANDOM.nextBytes(bytes);
    return ENCODER.encodeToString(bytes);
  }

  public static Optional<PublicCode> parse(String text) {
    byte[] bytes;
    try {
      bytes = Base64.getUrlDecoder().decode(text);
    } catch (IllegalArgumentException e) {
      return Optional.empty();
    }
    if (bytes.length != UUID_BYTES + SECRET_BYTES) {
      return Optional.empty();
    }
    var buffer = ByteBuffer.wrap(bytes);
    var tenantId = new UUID(buffer.getLong(), buffer.getLong());
    var secret = new byte[SECRET_BYTES];
    buffer.get(secret);
    return Optional.of(new PublicCode(tenantId, ENCODER.encodeToString(secret)));
  }

  public String text() {
    return ENCODER.encodeToString(
        ByteBuffer.allocate(UUID_BYTES + SECRET_BYTES)
            .putLong(tenantId.getMostSignificantBits())
            .putLong(tenantId.getLeastSignificantBits())
            .put(Base64.getUrlDecoder().decode(secret))
            .array());
  }
}
