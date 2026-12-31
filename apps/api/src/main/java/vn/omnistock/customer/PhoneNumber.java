package vn.omnistock.customer;

import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import vn.omnistock.error.BusinessException;

/** Một số chỉ có một cách viết, nên không tạo trùng khách vì dấu cách hay +84. */
public final class PhoneNumber {
  private static final Pattern VALID = Pattern.compile("0\\d{8,10}");
  private static final Pattern PUNCTUATION = Pattern.compile("[\\s.()-]");
  private static final int SHOWN = 3;

  private PhoneNumber() {}

  public static @Nullable String of(@Nullable String typed) {
    if (typed == null || typed.isBlank()) {
      return null;
    }
    var digits =
        PUNCTUATION.matcher(typed).replaceAll("").replaceFirst("^(\\+84|84(?=\\d{9}$))", "0");
    if (!VALID.matcher(digits).matches()) {
      throw BusinessException.invalid("INVALID_PHONE", "Số điện thoại chưa đúng");
    }
    return digits;
  }

  /** Đủ để hỏi lại khách, không đủ để chép danh sách số. */
  public static @Nullable String masked(@Nullable String phone) {
    return phone == null ? null : "•••" + phone.substring(phone.length() - SHOWN);
  }
}
