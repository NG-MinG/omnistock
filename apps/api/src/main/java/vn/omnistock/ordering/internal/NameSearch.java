package vn.omnistock.ordering.internal;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Tìm tên mặt hàng không dấu: mỗi từ đã gõ phải là phần đầu của một từ trong tên. */
final class NameSearch {
  private static final Pattern MARKS = Pattern.compile("\\p{M}+");
  private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{N}]+");

  private final List<String> wanted;

  NameSearch(String typed) {
    wanted = words(typed);
  }

  boolean matches(String name) {
    var words = words(name);
    return !wanted.isEmpty()
        && wanted.stream().allMatch(w -> words.stream().anyMatch(word -> word.startsWith(w)));
  }

  private static List<String> words(String text) {
    var plain =
        MARKS
            .matcher(Normalizer.normalize(text, Normalizer.Form.NFD))
            .replaceAll("")
            .toLowerCase(Locale.ROOT)
            .replace('đ', 'd');
    return Arrays.stream(BETWEEN_WORDS.split(plain)).filter(w -> !w.isEmpty()).toList();
  }
}
