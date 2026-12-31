package vn.omnistock.tenancy;

import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Một dòng khác nhau giữa hai bản của một phần cấu hình.
 *
 * @param field tên cố định trong phần đó, để web đặt nhãn
 * @param of thuộc về cái nào, như tên khu vực giao
 * @param from trống là chưa đặt, khác với 0
 */
public record ConfigLine(
    String field, @Nullable String of, @Nullable String from, @Nullable String to) {

  public static Stream<ConfigLine> of(String field, @Nullable Object from, @Nullable Object to) {
    return of(field, null, from, to);
  }

  /** Giống nhau thì không có dòng nào. */
  public static Stream<ConfigLine> of(
      String field, @Nullable String of, @Nullable Object from, @Nullable Object to) {
    return Objects.equals(from, to)
        ? Stream.empty()
        : Stream.of(new ConfigLine(field, of, text(from), text(to)));
  }

  private static @Nullable String text(@Nullable Object value) {
    return value == null ? null : value.toString();
  }
}
