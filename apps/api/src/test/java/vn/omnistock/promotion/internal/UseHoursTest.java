package vn.omnistock.promotion.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Khung giờ của voucher trong docs/specs/CRM-4. */
class UseHoursTest {
  private static final List<Integer> WEEK = List.of(1, 2, 3, 4, 5, 6, 7);
  private static final LocalDate FRIDAY = LocalDate.of(2026, 12, 25);

  @Test
  void theEndIsNotIncluded() {
    var lunch = hours("11:00", "14:00", List.of(5));
    assertThat(lunch.contains(at(FRIDAY, "10:59"), FRIDAY)).isFalse();
    assertThat(lunch.contains(at(FRIDAY, "11:00"), FRIDAY)).isTrue();
    assertThat(lunch.contains(at(FRIDAY, "13:59"), FRIDAY)).isTrue();
    assertThat(lunch.contains(at(FRIDAY, "14:00"), FRIDAY)).isFalse();
    assertThat(lunch.contains(at(FRIDAY.plusDays(1), "12:00"), FRIDAY.plusDays(1))).isFalse();
  }

  @Test
  void anOvernightRangeBelongsToTheDayItStarts() {
    var late = hours("22:00", "02:00", List.of(5));
    var saturday = FRIDAY.plusDays(1);
    assertThat(late.contains(at(FRIDAY, "23:00"), FRIDAY)).isTrue();
    // 01:00 sáng thứ Bảy vẫn là khung của thứ Sáu, dù cửa hàng chốt ngày lúc 0 giờ hay 4 giờ.
    assertThat(late.contains(at(saturday, "01:00"), saturday)).isTrue();
    assertThat(late.contains(at(saturday, "01:00"), FRIDAY)).isTrue();
    assertThat(late.dayOf(at(saturday, "01:00"), saturday)).isEqualTo(FRIDAY);
    assertThat(late.contains(at(saturday, "02:00"), FRIDAY)).isFalse();
    // 01:00 sáng thứ Sáu là khung của thứ Năm.
    assertThat(late.contains(at(FRIDAY, "01:00"), FRIDAY)).isFalse();
    assertThat(late.contains(at(saturday, "23:00"), saturday)).isFalse();
  }

  @Test
  void aWholeDayFollowsTheBusinessDay() {
    var friday = new UseHours(null, null, List.of(5));
    assertThat(friday.contains(at(FRIDAY.plusDays(1), "01:00"), FRIDAY)).isTrue();
    assertThat(friday.contains(at(FRIDAY.plusDays(1), "09:00"), FRIDAY.plusDays(1))).isFalse();
  }

  @Test
  void theLabelReadsLikeASign() {
    assertThat(hours("11:00", "14:00", WEEK).label()).isEqualTo("11:00–14:00");
    assertThat(hours("11:00", "14:00", List.of(1, 2, 3, 4, 5)).label())
        .isEqualTo("11:00–14:00 T2–T6");
    assertThat(new UseHours(null, null, List.of(6, 7)).label()).isEqualTo("T7, CN");
  }

  private static UseHours hours(String from, String to, List<Integer> days) {
    return new UseHours(LocalTime.parse(from), LocalTime.parse(to), days);
  }

  private static LocalDateTime at(LocalDate day, String time) {
    return day.atTime(LocalTime.parse(time));
  }
}
