package vn.omnistock.ordering.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import lombok.experimental.UtilityClass;

/** Băm nội dung một lệnh, để nhận ra gửi lại cùng ID nhưng khác nội dung. */
@UtilityClass
class Sha256 {
  static String hex(String text) {
    try {
      var digest = MessageDigest.getInstance("SHA-256");
      return HexFormat.of().formatHex(digest.digest(text.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e); // JDK nào cũng có SHA-256
    }
  }
}
