package vn.omnistock.stock;

import java.util.List;
import java.util.UUID;

/** Phiếu xuất hoặc kiểm kê làm giảm tồn vừa có hiệu lực. */
public record StockWrittenDown(UUID storeId, List<UUID> stockItemIds) {
  public StockWrittenDown {
    stockItemIds = List.copyOf(stockItemIds);
  }
}
