package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

/** Mốc ngừng nhận món theo vé (docs/specs/DIN-9, quy tắc 16). */
class OrderBuffetTest {
  private static final Instant ENDS = Instant.parse("2026-12-29T12:00:00Z");

  @Test
  void ticketDishesStopExactlyAtLastOrder() {
    assertThat(OrderBuffet.taking(ENDS, 15, Instant.parse("2026-12-29T11:44:59Z"))).isTrue();
    assertThat(OrderBuffet.taking(ENDS, 15, Instant.parse("2026-12-29T11:45:00Z"))).isFalse();
  }

  @Test
  void withoutAnEarlierStopTheyLastUntilTheEnd() {
    assertThat(OrderBuffet.taking(ENDS, 0, ENDS.minusSeconds(1))).isTrue();
    assertThat(OrderBuffet.taking(ENDS, 0, ENDS)).isFalse();
  }

  @Test
  void aPlanWithoutLimitNeverStops() {
    assertThat(OrderBuffet.taking(null, 15, Instant.MAX)).isTrue();
  }
}
