package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class MapGuardTest {
  private final AtomicLong now = new AtomicLong(Duration.ofDays(20_000).toMillis());
  private final MapGuard guard = new MapGuard(now::get, 2);

  @Test
  void fiveFailuresInARowPauseForAMinute() {
    for (int i = 0; i < 4; i++) {
      guard.failed();
    }
    guard.answered();
    for (int i = 0; i < 4; i++) {
      guard.failed();
    }
    assertThat(guard.paused()).isFalse();
    guard.failed();
    assertThat(guard.paused()).isTrue();
    now.addAndGet(60_000);
    assertThat(guard.paused()).isFalse();
    guard.failed(); // vẫn hỏng thì ngưng lại ngay
    assertThat(guard.paused()).isTrue();
  }

  @Test
  void theDailyTotalIsCappedAndStartsOverTheNextDay() {
    assertThat(guard.take()).isTrue();
    assertThat(guard.take()).isTrue();
    assertThat(guard.take()).isFalse();
    now.addAndGet(Duration.ofDays(1).toMillis());
    assertThat(guard.take()).isTrue();
  }
}
