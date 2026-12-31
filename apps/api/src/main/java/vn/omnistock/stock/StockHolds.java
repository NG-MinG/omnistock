package vn.omnistock.stock;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;

/**
 * Giữ hàng cho đơn chưa soạn (docs/specs/ORD-3, quy tắc 6). Chạy trong transaction của nơi gọi; nơi
 * gọi đã kiểm quyền và cửa hàng.
 */
public interface StockHolds {
  record ChannelReservation(
      UUID id, SalesChannel channel, UUID itemId, int quantity, Instant until) {}

  /**
   * @param measured số cân, trống với mặt hàng thường
   */
  record Wanted(UUID itemId, int quantity, @Nullable Integer measured) {
    public Wanted(UUID itemId, int quantity) {
      this(itemId, quantity, null);
    }
  }

  /**
   * Giữ tất cả hoặc không giữ gì.
   *
   * @return các mặt hàng không còn đủ; rỗng là đã giữ xong. Mặt hàng không có định lượng kho thì
   *     không giới hạn
   */
  Set<UUID> hold(UUID storeId, UUID orderId, Instant until, List<Wanted> wanted);

  /** Dời hạn giữ; dời về hiện tại là thôi giữ. */
  void holdUntil(UUID orderId, Instant until);

  /**
   * Còn bán được bao nhiêu phần, sau khi trừ số đang giữ. Mặt hàng không có định lượng thì vắng
   * mặt.
   */
  Map<UUID, Long> sellable(UUID storeId, Collection<UUID> itemIds);

  /** Lượng còn bán cho kênh, bỏ qua phần Flash Sale đã dành riêng cho chính kênh đó. */
  Map<UUID, Long> sellableForChannel(UUID storeId, SalesChannel channel, Collection<UUID> itemIds);

  /** Giữ toàn bộ lượng đã chọn cho Flash Sale, hoặc không giữ gì. */
  Set<UUID> holdForChannel(
      UUID storeId, UUID reservationId, SalesChannel channel, Instant until, List<Wanted> wanted);

  List<ChannelReservation> channelReservations(UUID storeId);

  boolean channelReservationExists(UUID storeId, UUID reservationId);

  void releaseChannelReservation(UUID storeId, UUID reservationId);
}
