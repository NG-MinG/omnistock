package vn.omnistock.ordering;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import vn.omnistock.tenancy.TenantContext;

/**
 * Ngày kinh doanh: bán lúc 01:00 thuộc ngày hôm trước. Mỗi cửa hàng tự đặt giờ chốt; ngày được ghi
 * vào từng dòng lúc phát sinh, nên đổi giờ chốt không làm số cũ nhảy sang ngày khác.
 */
public final class BusinessDay {
  private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

  private BusinessDay() {}

  public static LocalDate of(Instant time) {
    return of(clockAt(time));
  }

  /** {@code clock}: ngày giờ trên đồng hồ treo ở cửa hàng. */
  public static LocalDate of(LocalDateTime clock) {
    return clock.minusHours(TenantContext.dayClosesAt()).toLocalDate();
  }

  /** Ngày giờ trên đồng hồ treo ở cửa hàng. */
  public static LocalDateTime clockAt(Instant time) {
    return time.atZone(ZONE).toLocalDateTime();
  }

  /** Giờ trên đồng hồ treo ở cửa hàng. */
  public static int hourOf(Instant time) {
    return time.atZone(ZONE).getHour();
  }
}
