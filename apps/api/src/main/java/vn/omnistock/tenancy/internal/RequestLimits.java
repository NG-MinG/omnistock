package vn.omnistock.tenancy.internal;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.LongSupplier;
import lombok.RequiredArgsConstructor;

/**
 * Đếm yêu cầu theo từng phút, trong bộ nhớ của một máy. Chạy nhiều bản API thì mỗi bản đếm riêng;
 * lúc đó chuyển bộ đếm sang Valkey (docs/adr/0006).
 */
@RequiredArgsConstructor
class RequestLimits {
  private record Window(long minute, ConcurrentMap<String, Integer> used) {}

  private final LongSupplier clockMillis;
  private final AtomicReference<Window> current =
      new AtomicReference<>(new Window(-1, new ConcurrentHashMap<>()));

  /** Tính thêm một yêu cầu cho {@code key}; false nếu phút này đã dùng hết. */
  boolean allow(String key, int perMinute) {
    long minute = clockMillis.getAsLong() / 60_000;
    // Sang phút mới thì bỏ cả bảng cũ, nên bộ nhớ không phình theo số người từng ghé.
    var window =
        current.updateAndGet(
            w -> w.minute() == minute ? w : new Window(minute, new ConcurrentHashMap<>()));
    return window.used().merge(key, 1, Integer::sum) <= perMinute;
  }

  long secondsLeft() {
    return 60 - clockMillis.getAsLong() / 1000 % 60;
  }
}
