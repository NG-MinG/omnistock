package vn.omnistock.media.internal;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** Hai cỡ được lưu. Số là cạnh dài nhất tính bằng điểm ảnh. */
@Getter(AccessLevel.PACKAGE)
@RequiredArgsConstructor
enum PhotoSize {
  SMALL(320),
  LARGE(1200);

  private final int longestSide;

  String path() {
    return name().toLowerCase(Locale.ROOT);
  }

  static Optional<PhotoSize> of(String path) {
    return Arrays.stream(values()).filter(s -> s.path().equals(path)).findFirst();
  }
}
