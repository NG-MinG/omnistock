package vn.omnistock.tenancy.internal;

import java.util.Locale;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Token chỉ trả lời "đây là ai" và "đã chứng minh bằng mấy lớp". Email chỉ có giá trị khi Keycloak
 * đã xác minh.
 */
record Identity(UUID userId, @Nullable String verifiedEmail, boolean secondFactor) {
  static Identity from(Jwt jwt) {
    UUID userId;
    try {
      userId = UUID.fromString(jwt.getSubject());
    } catch (IllegalArgumentException | NullPointerException e) {
      throw new AccessDeniedException("Token không có mã người dùng hợp lệ", e);
    }
    var email = jwt.getClaimAsString("email");
    boolean verified = Boolean.TRUE.equals(jwt.getClaim("email_verified"));
    return new Identity(
        userId, verified && email != null ? normalize(email) : null, usedSecondFactor(jwt));
  }

  /**
   * Keycloak ghi {@code acr = 2} khi ứng dụng xin mức 2, và {@code amr = otp} khi tự hỏi người đã
   * cài mã. Luồng đăng nhập nằm trong infra/staging/realm.json.
   */
  private static boolean usedSecondFactor(Jwt jwt) {
    var methods = jwt.getClaimAsStringList("amr");
    return "2".equals(jwt.getClaimAsString("acr")) || (methods != null && methods.contains("otp"));
  }

  static String normalize(String email) {
    return email.strip().toLowerCase(Locale.ROOT);
  }
}
