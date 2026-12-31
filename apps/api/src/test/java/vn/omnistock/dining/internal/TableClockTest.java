package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import vn.omnistock.catalog.TimePricing.Rate;
import vn.omnistock.dining.internal.TableClock.Cost;

/** Cách tính tiền của docs/specs/DIN-6. Bàn 60.000 một giờ, 18:00 đổi giá. */
class TableClockTest {
  private static final Instant FIVE_PM = Instant.parse("2026-12-25T10:00:00Z");
  private static final Instant SIX_PM = minute(60);
  private static final List<Rate> EVENING =
      List.of(new Rate(FIVE_PM, 60_000), new Rate(SIX_PM, 90_000));

  @Test
  void eachMinuteCostsWhatItCostWhenItBegan() {
    assertThat(clock(1, EVENING).costUntil(minute(90))).isEqualTo(new Cost(90, 105_000));
    assertThat(clock(1, EVENING).costUntil(minute(60))).isEqualTo(new Cost(60, 60_000));
    assertThat(clock(1, EVENING).costUntil(minute(61))).isEqualTo(new Cost(61, 61_500));
  }

  @Test
  void roundingUpNeverReachesAPriceTheGuestDidNotSitThrough() {
    assertThat(clock(30, EVENING).costUntil(minute(50))).isEqualTo(new Cost(60, 60_000));
    assertThat(clock(60, EVENING).costUntil(minute(59))).isEqualTo(new Cost(60, 60_000));
    assertThat(clock(15, EVENING).costUntil(minute(59))).isEqualTo(new Cost(60, 60_000));
    // 70 phút tính 90: 60 phút giá thường, 30 phút giá tối.
    assertThat(clock(30, EVENING).costUntil(minute(70))).isEqualTo(new Cost(90, 105_000));
    assertThat(clock(60, EVENING).costUntil(FIVE_PM.plusSeconds(20)))
        .as("chưa đủ một phút vẫn tính bước tối thiểu")
        .isEqualTo(new Cost(60, 60_000));
  }

  @Test
  void theFractionIsDroppedOnceFromTheTotal() {
    var odd = List.of(new Rate(FIVE_PM, 50_000), new Rate(minute(1), 70_000));
    // 50.000/60 + 70.000/60 = 2.000 đúng; bỏ lẻ từng phần thì chỉ còn 1.999.
    assertThat(clock(1, odd).costUntil(minute(2))).isEqualTo(new Cost(2, 2_000));
  }

  @Test
  void severalTurnsAddUpToTheBilledMinutes() {
    var turns =
        List.of(
            new Rate(FIVE_PM, 60_000),
            new Rate(minute(60), 90_000),
            new Rate(minute(420), 40_000),
            new Rate(minute(1_500), 60_000));
    for (int sat : List.of(1, 60, 61, 419, 421, 1_499, 1_501, 5_000)) {
      var view = stopped(clock(15, turns), minute(sat)).view("Phòng 1", false);
      assertThat(view.parts().stream().mapToInt(p -> p.minutes()).sum())
          .as("%d phút", sat)
          .isEqualTo(view.minutes());
      assertThat(view.parts().stream().mapToLong(p -> p.minutes() * p.hourlyRate()).sum() / 60)
          .isEqualTo(view.amount());
    }
    assertThat(stopped(clock(1, turns), minute(1_501)).view("Phòng 1", false).parts())
        .extracting(p -> p.minutes())
        .containsExactly(60, 360, 1_080, 1);
  }

  @Test
  void withoutTurnsNothingChanges() {
    for (long sat : LongStream.of(1, 7, 59, 61, 95).toArray()) {
      long billed = Math.ceilDiv(sat, 15) * 15;
      assertThat(clock(15, List.of()).costUntil(minute(sat)))
          .isEqualTo(new Cost((int) billed, 60_000 * billed / 60));
    }
    assertThat(clock(15, List.of()).costUntil(FIVE_PM)).isEqualTo(Cost.FREE);
  }

  @Test
  void timeMissedAfterAnEarlyStopIsPricedMinuteByMinute() {
    var early = stopped(clock(15, EVENING), minute(30));
    assertThat(early.missedUntil(minute(90)))
        .as("30 phút 60.000, 30 phút 90.000")
        .isEqualTo(75_000);
    assertThat(early.missedUntil(minute(30))).isZero();
    assertThat(stopped(clock(15, List.of()), minute(30)).missedUntil(minute(90))).isEqualTo(60_000);
  }

  private static TableClock stopped(TableClock clock, Instant end) {
    clock.endAt(end, UUID.randomUUID(), UUID.randomUUID());
    return clock;
  }

  private static TableClock clock(int step, List<Rate> rates) {
    var table = new DiningTable(UUID.randomUUID(), UUID.randomUUID());
    table.apply(new TableView(null, "A", "Phòng 1", 0, true, 0L, 60_000L, step, null));
    return new TableClock(table, UUID.randomUUID(), FIVE_PM, rates);
  }

  private static Instant minute(long after) {
    return FIVE_PM.plusSeconds(after * 60);
  }
}
