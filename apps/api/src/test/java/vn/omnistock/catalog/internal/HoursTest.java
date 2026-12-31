package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/** AC9 của docs/specs/CAT-6. 21/12/2026 là thứ Hai. */
class HoursTest {
  private static final List<Integer> ALL_WEEK = List.of(1, 2, 3, 4, 5, 6, 7);

  @Test
  void theStartCountsAndTheEndDoesNot() {
    var breakfast = new Menu.Hours("06:00", "10:00", ALL_WEEK);
    assertThat(breakfast.contains(at(21, 5, 59))).isFalse();
    assertThat(breakfast.contains(at(21, 6, 0))).isTrue();
    assertThat(breakfast.contains(at(21, 9, 59))).isTrue();
    assertThat(breakfast.contains(at(21, 10, 0))).isFalse();
  }

  @Test
  void anOvernightMenuBelongsToTheDayItStarts() {
    var saturdayNight = new Menu.Hours("22:00", "02:00", List.of(6));
    assertThat(saturdayNight.contains(at(26, 21, 59))).isFalse();
    assertThat(saturdayNight.contains(at(26, 22, 0))).isTrue();
    assertThat(saturdayNight.contains(at(27, 1, 59))).as("rạng sáng Chủ nhật").isTrue();
    assertThat(saturdayNight.contains(at(27, 2, 0))).isFalse();
    assertThat(saturdayNight.contains(at(27, 22, 30))).as("tối Chủ nhật").isFalse();
    assertThat(saturdayNight.contains(at(26, 1, 0))).as("rạng sáng thứ Bảy").isFalse();
    var sundayNight = new Menu.Hours("22:00", "02:00", List.of(7));
    assertThat(sundayNight.contains(at(28, 1, 0))).as("rạng sáng thứ Hai").isTrue();
  }

  @Test
  void onlyTheChosenDays() {
    var weekdays = new Menu.Hours("10:00", "14:00", List.of(1, 2, 3, 4, 5));
    assertThat(weekdays.contains(at(25, 11, 0))).isTrue();
    assertThat(weekdays.contains(at(26, 11, 0))).isFalse();
  }

  @Test
  void labelsReadLikeASign() {
    assertThat(new Menu.Hours("06:00", "10:00", ALL_WEEK).label()).isEqualTo("06:00–10:00");
    assertThat(new Menu.Hours("06:00", "10:00", List.of(1, 2, 3, 4, 5)).label())
        .isEqualTo("06:00–10:00 T2–T6");
    assertThat(new Menu.Hours("06:00", "10:00", List.of(6, 7)).label())
        .isEqualTo("06:00–10:00 T7, CN");
    assertThat(new Menu.Hours("06:00", "10:00", List.of(1, 3, 4)).label())
        .isEqualTo("06:00–10:00 T2, T4, T5");
  }

  private static LocalDateTime at(int day, int hour, int minute) {
    return LocalDateTime.of(2026, 12, day, hour, minute);
  }
}
