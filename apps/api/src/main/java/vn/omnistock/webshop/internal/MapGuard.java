package vn.omnistock.webshop.internal;

import java.util.function.LongSupplier;

/**
 * Hỏng liên tục thì ngưng gọi một phút, để khách không phải chờ hết giờ từng lần; và chặn tổng số
 * lượt mỗi ngày. Đếm trong bộ nhớ của một bản API.
 */
class MapGuard {
  private static final int FAILURES = 5;
  private static final long PAUSE_MILLIS = 60_000;
  private static final long DAY_MILLIS = 86_400_000;

  private final LongSupplier clockMillis;
  private final int callsPerDay;
  private int failures;
  private long pausedUntil;
  private long day;
  private int calls;

  MapGuard(LongSupplier clockMillis, int callsPerDay) {
    this.clockMillis = clockMillis;
    this.callsPerDay = callsPerDay;
  }

  synchronized boolean paused() {
    return clockMillis.getAsLong() < pausedUntil;
  }

  /** Tính thêm một lượt; false nếu hôm nay đã dùng hết. */
  synchronized boolean take() {
    long today = clockMillis.getAsLong() / DAY_MILLIS;
    if (today != day) {
      day = today;
      calls = 0;
    }
    if (calls >= callsPerDay) {
      return false;
    }
    calls++;
    return true;
  }

  synchronized void answered() {
    failures = 0;
  }

  synchronized void failed() {
    failures++;
    if (failures >= FAILURES) {
      pausedUntil = clockMillis.getAsLong() + PAUSE_MILLIS;
    }
  }
}
