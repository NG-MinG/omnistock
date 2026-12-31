package vn.omnistock.stock;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Giữ hàng cho đơn chưa soạn (docs/specs/ORD-3, quy tắc 6). Chạy trong transaction của nơi gọi; nơi
 * gọi đã kiểm quyền và cửa hàng.
 */
public interface StockHolds {
  record Wanted(UUID itemId, int quantity) {}

  /**
   * Giữ tất cả hoặc không giữ gì.
   *
   * @return các món không còn đủ; rỗng là đã giữ xong. Món không có định lượng kho thì không giới
   *     hạn
   */
  Set<UUID> hold(UUID storeId, UUID orderId, Instant until, List<Wanted> wanted);

  /** Dời hạn giữ; dời về hiện tại là thôi giữ. */
  void holdUntil(UUID orderId, Instant until);

  /** Còn bán được bao nhiêu phần, sau khi trừ số đang giữ. Món không có định lượng thì vắng mặt. */
  Map<UUID, Long> sellable(UUID storeId, Collection<UUID> itemIds);
}
