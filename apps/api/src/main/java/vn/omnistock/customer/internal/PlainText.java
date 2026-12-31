package vn.omnistock.customer.internal;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/** Chữ thường, không dấu, một dấu cách giữa hai từ. */
final class PlainText {
  private static final Pattern MARKS = Pattern.compile("\\p{M}+");
  private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{N}]+");

  private PlainText() {}

  static String of(String text) {
    var plain =
        MARKS
            .matcher(Normalizer.normalize(text, Normalizer.Form.NFD))
            .replaceAll("")
            .toLowerCase(Locale.ROOT)
            .replace('đ', 'd');
    return BETWEEN_WORDS.matcher(plain).replaceAll(" ").strip();
  }
}
