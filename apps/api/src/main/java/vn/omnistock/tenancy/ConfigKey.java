package vn.omnistock.tenancy;

import java.util.List;
import lombok.Getter;

/**
 * Các phần cấu hình lưu lịch sử, trả về và chép được (docs/specs/TEN-18, TEN-17). Tên nằm trong
 * database: chỉ thêm, không đổi. Thứ tự khai báo cũng là thứ tự khóa khi chép nhiều phần.
 */
@Getter
public enum ConfigKey {
  LEVELS(true, true),
  DAY_CLOSE(true, false),
  REASONS(true, false),
  DISCOUNT_LIMITS(false, true),
  CASH_ROUNDING(false, true),
  PRINT_BILL(false, true),
  PRINT_RECEIPT(false, true),
  PRINT_DELIVERY(false, true),
  PRINT_RETURN(false, true),
  PRINT_CASH_MOVE(false, true),
  PRINT_SHIFT(false, true),
  PRINT_STOCK(false, true),
  PRINT_QUOTE(false, true),
  WEB_SHOP(false, true);

  /** Đặt chung cho cả cửa hàng được. */
  private final boolean ofShop;

  /** Đặt cho từng cửa hàng được, nên chép được. */
  private final boolean ofStore;

  ConfigKey(boolean ofShop, boolean ofStore) {
    this.ofShop = ofShop;
    this.ofStore = ofStore;
  }

  public static List<ConfigKey> withHistory() {
    return List.of(values());
  }
}
