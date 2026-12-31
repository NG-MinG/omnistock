package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;

/** Mặt hàng đã bán trong kỳ, chỉ tính đơn hoàn tất. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface ItemSales {
  /**
   * @param name tên lúc bán gần nhất
   * @param amount theo giá lúc bán, trước khi giảm giá cả đơn; không gồm mặt hàng tặng
   * @param measured tổng số cân, gồm cả phần tặng; 0 với mặt hàng thường
   */
  record Sold(
      UUID itemId,
      String name,
      long quantity,
      long gifts,
      long amount,
      long measured,
      @Nullable Measure measure) {}

  /** {@code sales}: tiền mặt hàng sau giảm giá, không gồm phí giao, chưa trừ hoàn tiền. */
  record Summary(long sales, long refunded, List<Sold> items) {
    public Summary {
      items = List.copyOf(items);
    }
  }

  Summary itemSales(UUID storeId, Period period);
}
