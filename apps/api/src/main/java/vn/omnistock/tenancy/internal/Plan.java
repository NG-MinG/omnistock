package vn.omnistock.tenancy.internal;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.jspecify.annotations.Nullable;

/** Gói cước đang ở đâu so với hạn (docs/specs/TEN-4). */
final class Plan {
  enum State {
    /** Chưa ghi gói: không giới hạn. */
    NONE,
    ACTIVE,
    /** Sắp hết hạn. */
    ENDING,
    /** Hết hạn, trong những ngày chờ: vẫn làm việc bình thường. */
    GRACE,
    /** Chỉ xem và làm xong việc dở. */
    READ_ONLY
  }

  static final int REMIND_DAYS = 14;
  static final int GRACE_DAYS = 7;
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  /** Như ngày kinh doanh ở module ordering: cửa hàng bán khuya không bị khóa giữa ca. */
  private static final int DAY_STARTS_AT_HOUR = 4;

  private Plan() {}

  static LocalDate today() {
    return ZonedDateTime.now(VIETNAM).minusHours(DAY_STARTS_AT_HOUR).toLocalDate();
  }

  static State stateOn(@Nullable LocalDate endsOn, LocalDate today) {
    if (endsOn == null) {
      return State.NONE;
    }
    if (today.isAfter(endsOn.plusDays(GRACE_DAYS))) {
      return State.READ_ONLY;
    }
    if (today.isAfter(endsOn)) {
      return State.GRACE;
    }
    return today.isBefore(endsOn.minusDays(REMIND_DAYS)) ? State.ACTIVE : State.ENDING;
  }
}
