package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class RequestLimitsTest {
  private final AtomicLong now = new AtomicLong(600_000);
  private final RequestLimits limits = new RequestLimits(now::get);

  @Test
  void eachKeyHasItsOwnAllowanceThatReturnsNextMinute() {
    assertThat(limits.allow("a", 2)).isTrue();
    assertThat(limits.allow("a", 2)).isTrue();
    assertThat(limits.allow("a", 2)).isFalse();
    assertThat(limits.allow("b", 2)).isTrue();
    now.addAndGet(59_000);
    assertThat(limits.allow("a", 2)).isFalse();
    assertThat(limits.secondsLeft()).isEqualTo(1);
    now.addAndGet(1_000);
    assertThat(limits.allow("a", 2)).isTrue();
  }

  @Test
  void requestsArrivingTogetherAreAllCounted() {
    long allowed =
        IntStream.range(0, 10_000).parallel().filter(i -> limits.allow("a", 1_000)).count();
    assertThat(allowed).isEqualTo(1_000);
  }
}
