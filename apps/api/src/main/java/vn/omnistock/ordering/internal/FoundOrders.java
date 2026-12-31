package vn.omnistock.ordering.internal;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Các đơn có bán mặt hàng đang tìm, mới nhất trước. {@code serial} chỉ có khi tìm bằng serial.
 *
 * @param more còn đơn khớp nữa nhưng không liệt kê
 */
record FoundOrders(List<Found> orders, boolean more) {
  static final int MOST = 100;

  record MatchedItem(String name, long quantity, @Nullable String serial) {}

  record Found(OrderListEntry order, List<MatchedItem> matched) {}
}
