package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;

/** Món đã bán trong kỳ, chỉ tính đơn hoàn tất. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface ItemSales {
  /**
   * @param name tên lúc bán gần nhất
   * @param amount theo giá lúc bán, trước khi giảm giá cả đơn; không gồm món tặng
   * @param measured tổng số cân, gồm cả phần tặng; 0 với món thường
   */
  record Sold(
      UUID itemId,
      String name,
      long quantity,
      long gifts,
      long amount,
      long measured,
      @Nullable Measure measure) {}

  /** Món theo vé buffet, không có trong {@code items}. {@code extras}: tiền tùy chọn trả thêm. */
  record TicketDish(UUID itemId, long quantity, long measured, long extras) {}

  /** {@code sales}: tiền món sau giảm giá, không gồm phí dịch vụ, chưa trừ hoàn tiền. */
  record Summary(long sales, long refunded, List<Sold> items, List<TicketDish> inTicket) {
    public Summary {
      items = List.copyOf(items);
      inTicket = List.copyOf(inTicket);
    }
  }

  Summary itemSales(UUID storeId, Period period);
}
