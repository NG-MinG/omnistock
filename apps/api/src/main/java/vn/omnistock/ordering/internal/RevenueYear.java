package vn.omnistock.ordering.internal;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Doanh thu một năm của cả cửa hàng.
 *
 * @param version trống khi năm này chưa đặt gì; {@code mark} khi đó lấy theo năm trước
 * @param counted số đem so với mức: {@code sales} cộng {@code soldBefore}
 * @param refunded đã hoàn trong năm, chưa trừ vào {@code sales}
 */
record RevenueYear(
    int year,
    @Nullable Long mark,
    long soldBefore,
    @Nullable Integer version,
    long sales,
    long refunded,
    long counted,
    RevenueState state,
    List<MonthRevenue> months,
    List<StoreRevenue> stores) {
  enum RevenueState {
    NOT_SET,
    BELOW,
    NEAR,
    REACHED;

    private static final int NEAR_PERCENT = 80;

    static RevenueState of(@Nullable Long mark, long counted) {
      if (mark == null) {
        return NOT_SET;
      }
      if (counted >= mark) {
        return REACHED;
      }
      return Math.multiplyExact(counted, 100L) >= Math.multiplyExact(mark, NEAR_PERCENT)
          ? NEAR
          : BELOW;
    }
  }

  record MonthRevenue(int month, long orders, long sales) {}

  record StoreRevenue(UUID storeId, String name, long orders, long sales) {}
}
