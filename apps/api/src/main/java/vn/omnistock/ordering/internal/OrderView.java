package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.internal.OrderDiscount.DiscountKind;

/**
 * Một đơn đầy đủ.
 *
 * @param channelOrderedAt lúc khách đặt trên sàn, chỉ có với đơn nhập từ file
 * @param subtotal tổng các mặt hàng chưa hủy, trước khi giảm
 * @param surcharge phí giao đang thu; 0 khi đơn không còn mặt hàng
 * @param total số khách phải trả, sau giảm, gồm phí giao
 * @param due âm nghĩa là đã thu dư
 * @param awaitingReturn đơn đổi hàng, khóa tới khi phiếu trả được duyệt
 * @param priceGroupId nhóm giá của khách, hàng đổi cũng tính theo nhóm này
 * @param priceGroup nhóm giá đã áp cho ít nhất một mặt hàng
 * @param quoteId báo giá mà đơn này giao một chuyến
 * @param discounts các khoản đang có hiệu lực hoặc đang chờ duyệt
 */
record OrderView(
    UUID id,
    int number,
    OrderKind kind,
    SalesChannel channel,
    @Nullable String channelCode,
    @Nullable Instant channelOrderedAt,
    String label,
    OrderStatus status,
    LocalDate businessDate,
    Instant openedAt,
    long subtotal,
    long surcharge,
    long total,
    long paid,
    long refunded,
    long due,
    int billPrints,
    @Nullable UUID priceGroupId,
    @Nullable String priceGroup,
    @Nullable UUID quoteId,
    boolean awaitingReturn,
    List<DiscountView> discounts,
    List<OrderLineView> lines) {
  /**
   * {@code warrantyMonths} trống là không ghi serial. {@code measured}, {@code measure}, {@code
   * rate}: số cân và giá một kg, trống với mặt hàng thường. {@code channelListPrice}: giá kênh lúc
   * nhập đơn từ file sàn, để so với {@code unitPrice}.
   */
  record OrderLineView(
      UUID id,
      UUID roundId,
      String name,
      List<String> options,
      long unitPrice,
      int quantity,
      long amount,
      @Nullable String note,
      LineStatus status,
      @Nullable Integer warrantyMonths,
      Instant sentAt,
      @Nullable UUID giftId,
      @Nullable Integer measured,
      @Nullable Measure measure,
      @Nullable Long rate,
      boolean service,
      @Nullable Long channelListPrice,
      @Nullable PendingCancel pendingCancel) {}

  /**
   * @param lineId mặt hàng được tặng; null là giảm toàn đơn
   * @param value số tiền giảm, hoặc sẽ giảm nếu {@code pending}
   */
  record DiscountView(
      UUID id,
      DiscountKind kind,
      @Nullable UUID lineId,
      @Nullable Integer percent,
      long value,
      DiscountReason reason,
      @Nullable String note,
      boolean pending) {}

  record PendingCancel(
      UUID id,
      CancelReason reason,
      @Nullable String note,
      UUID requestedBy,
      @Nullable Instant appliesFrom) {}
}
