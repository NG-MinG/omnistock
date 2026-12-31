package vn.omnistock.promotion.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import vn.omnistock.ordering.BusinessDay;

/** Một lúc trên đồng hồ của cửa hàng, và ngày kinh doanh nó thuộc về. */
record FormulaClock(LocalDateTime clock, LocalDate businessDay) {
  static FormulaClock now() {
    return at(BusinessDay.clockAt(Instant.now()));
  }

  static FormulaClock at(LocalDateTime clock) {
    return new FormulaClock(clock, BusinessDay.of(clock));
  }
}
