package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Hạn TikTok Shop theo CHN-11; nguồn hiện có là thứ cấp, nên đối chiếu Seller Center trước pilot.
 */
final class HandoverDeadline {
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final LocalTime CUTOFF = LocalTime.of(14, 0);
  private static final LocalTime END_OF_DAY = LocalTime.of(23, 59, 59);

  private HandoverDeadline() {}

  static Instant of(Instant orderedAt) {
    var local = orderedAt.atZone(VIETNAM);
    LocalDate dueDay = local.toLocalDate();
    if (local.toLocalTime().isAfter(CUTOFF)) {
      dueDay = nextWeekday(dueDay.plusDays(1));
    }
    return ZonedDateTime.of(dueDay, END_OF_DAY, VIETNAM)
        .toInstant()
        .truncatedTo(ChronoUnit.SECONDS);
  }

  private static LocalDate nextWeekday(LocalDate day) {
    while (day.getDayOfWeek().getValue() > 5) {
      day = day.plusDays(1);
    }
    return day;
  }
}
