package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import vn.omnistock.catalog.SalesChannel;

/** Đơn sàn vừa ghi; stock dùng để tiêu lượng khuyến mãi dành riêng cho đúng kênh. */
public record MarketplaceItemsSold(UUID storeId, SalesChannel channel, List<Line> lines) {
  public record Line(UUID itemId, int quantity) {}

  public MarketplaceItemsSold {
    lines = List.copyOf(lines);
  }
}
