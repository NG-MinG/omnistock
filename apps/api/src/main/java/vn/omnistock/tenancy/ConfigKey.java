package vn.omnistock.tenancy;

import java.util.List;
import java.util.stream.Stream;
import lombok.Getter;

/**
 * Các phần cấu hình lưu lịch sử, trả về và chép được (docs/specs/TEN-18, TEN-17). Tên nằm trong
 * database: chỉ thêm, không đổi. Thứ tự khai báo cũng là thứ tự khóa khi chép nhiều phần.
 */
@Getter
public enum ConfigKey {
  /**
   * Chỉ chép sang cửa hàng chưa có bàn; không có lịch sử, không trả về được. Đứng đầu vì tạo bàn có
   * thể ghi mốc mở quán, phải xong trước dòng nhật ký đầu tiên.
   */
  TABLES(false, true),
  LEVELS(true, true),
  DAY_CLOSE(true, false),
  REASONS(true, false),
  SERVICE_CHARGE(false, true),
  DISCOUNT_LIMITS(false, true),
  CASH_ROUNDING(false, true),
  PRINT_BILL(false, true),
  PRINT_RECEIPT(false, true),
  PRINT_KITCHEN(false, true),
  PRINT_DELIVERY(false, true),
  PRINT_RETURN(false, true),
  PRINT_CASH_MOVE(false, true),
  PRINT_SHIFT(false, true),
  PRINT_STOCK(false, true),
  PRINT_QUOTE(false, true),
  WEB_SHOP(false, true);

  /** Đặt chung cho cả quán được. */
  private final boolean ofShop;

  /** Đặt cho từng cửa hàng được, nên chép được. */
  private final boolean ofStore;

  ConfigKey(boolean ofShop, boolean ofStore) {
    this.ofShop = ofShop;
    this.ofStore = ofStore;
  }

  public static List<ConfigKey> withHistory() {
    return Stream.of(values()).filter(k -> k != TABLES).toList();
  }
}
