package vn.omnistock.ordering;

import java.time.LocalDate;
import vn.omnistock.error.BusinessException;

/** Khoảng ngày kinh doanh của một báo cáo, tính cả hai đầu. */
public record Period(LocalDate from, LocalDate to) {
  private static final int LONGEST_DAYS = 92;

  public Period {
    if (to.isBefore(from) || from.plusDays(LONGEST_DAYS).isBefore(to)) {
      throw BusinessException.conflict("BAD_PERIOD", "Chọn khoảng ngày không quá 3 tháng");
    }
  }
}
