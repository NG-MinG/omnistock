package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import vn.omnistock.stock.internal.LossViews.LossAmount;
import vn.omnistock.stock.internal.LossViews.Standout;
import vn.omnistock.stock.internal.LossViews.StandoutReason;
import vn.omnistock.tenancy.Settings.InForce;

/** Ngưỡng "cần xem lại": AC4, AC5 của docs/specs/INV-6. */
class LossTest {
  private static final LossAmount NOTHING = LossAmount.NONE;

  @Test
  void standsOutExactlyAtTheThresholds() {
    var others = List.of(20_000L, 33_333L, 900_000L);
    assertThat(LossService.standout(3, cost(100_000), others, NOTHING, InForce.STANDARD))
        .isEqualTo(new Standout(StandoutReason.ABOVE_OTHERS, 33_333, 3));
    assertThat(LossService.standout(2, cost(100_000), others, NOTHING, InForce.STANDARD)).isNull();
    assertThat(LossService.standout(3, cost(99_999), others, NOTHING, InForce.STANDARD)).isNull();
    assertThat(
            LossService.standout(
                3, cost(100_000), List.of(33_334L, 33_334L), NOTHING, InForce.STANDARD))
        .isNull();
  }

  @Test
  void onePersonIsNotEnoughToCompareWith() {
    assertThat(LossService.standout(5, cost(900_000), List.of(10_000L), NOTHING, InForce.STANDARD))
        .isNull();
    assertThat(
            LossService.standout(
                5, cost(900_000), List.of(10_000L), cost(300_000), InForce.STANDARD))
        .isEqualTo(new Standout(StandoutReason.ABOVE_BEFORE, 300_000, 3));
    assertThat(LossService.standout(5, cost(900_000), List.of(), cost(300_001), InForce.STANDARD))
        .isNull();
  }

  @Test
  void anIncompletePastIsNotAYardstick() {
    var partly = new LossAmount(10_000L, true);
    assertThat(LossService.standout(5, cost(900_000), List.of(), partly, InForce.STANDARD))
        .isNull();
    assertThat(
            LossService.standout(
                5, new LossAmount(null, true), List.of(1L, 1L), NOTHING, InForce.STANDARD))
        .isNull();
  }

  @Test
  void medianOfAnEvenNumberOfPeopleIsTheMiddle() {
    assertThat(
            LossService.standout(
                3, cost(300_000), List.of(50_000L, 150_000L), NOTHING, InForce.STANDARD))
        .isEqualTo(new Standout(StandoutReason.ABOVE_OTHERS, 100_000, 3));
  }

  private static LossAmount cost(long amount) {
    return new LossAmount(amount, false);
  }
}
