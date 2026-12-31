package vn.omnistock.promotion.internal;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Lúc nào voucher dùng được. Khung giờ qua đêm thuộc ngày bắt đầu.
 *
 * @param from trống cùng {@code to}: cả ngày
 * @param days 1 là thứ Hai, tăng dần, ít nhất một ngày
 */
record UseHours(@Nullable LocalTime from, @Nullable LocalTime to, List<Integer> days) {
  /** Ngày mà lúc này được tính vào; ngoài khung giờ thì là {@code businessDay}. */
  LocalDate dayOf(LocalDateTime now, LocalDate businessDay) {
    if (from == null || to == null || !inClock(now.toLocalTime())) {
      return businessDay;
    }
    boolean afterMidnight = to.isBefore(from) && now.toLocalTime().isBefore(to);
    return afterMidnight ? now.toLocalDate().minusDays(1) : now.toLocalDate();
  }

  boolean contains(LocalDateTime now, LocalDate businessDay) {
    return inClock(now.toLocalTime())
        && days.contains(dayOf(now, businessDay).getDayOfWeek().getValue());
  }

  /** "11:00–14:00 T2–T6". */
  String label() {
    var clock = from == null || to == null ? "" : from + "–" + to;
    return (clock + " " + daysLabel()).strip();
  }

  private boolean inClock(LocalTime time) {
    if (from == null || to == null) {
      return true;
    }
    return to.isBefore(from)
        ? !time.isBefore(from) || time.isBefore(to)
        : !time.isBefore(from) && time.isBefore(to);
  }

  private String daysLabel() {
    if (days.size() == 7) {
      return "";
    }
    boolean inARow = days.size() > 2 && days.getLast() - days.getFirst() == days.size() - 1;
    return inARow
        ? dayName(days.getFirst()) + "–" + dayName(days.getLast())
        : days.stream().map(UseHours::dayName).collect(Collectors.joining(", "));
  }

  private static String dayName(int day) {
    return day == 7 ? "CN" : "T" + (day + 1);
  }
}
