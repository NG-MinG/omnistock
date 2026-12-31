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
 * @param subtotal tổng các món chưa hủy, trước khi giảm
 * @param servicePercent mức phí dịch vụ chốt lúc mở bàn; 0 là không thu
 * @param surcharge phụ thu bàn đang thu; 0 khi chưa có món
 * @param timeCharge tiền giờ đã chốt; đồng hồ còn chạy thì chưa có ở đây
 * @param total số khách phải trả, sau giảm, gồm phí dịch vụ, phụ thu và tiền giờ
 * @param due âm nghĩa là đã thu dư
 * @param awaitingReturn đơn đổi hàng, khóa tới khi phiếu trả được duyệt
 * @param priceGroupId nhóm giá của khách, hàng đổi cũng tính theo nhóm này
 * @param priceGroup nhóm giá đã áp cho ít nhất một món
 * @param quoteId báo giá mà đơn này giao một chuyến
 * @param mergedInto bill đã nhận hết món của đơn này
 * @param bills các bill đang mở của bàn, bill chính đứng đầu; có cả đơn này nếu còn mở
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
    int servicePercent,
    long serviceFee,
    long surcharge,
    long timeCharge,
    long total,
    long paid,
    long refunded,
    long due,
    int billPrints,
    @Nullable UUID priceGroupId,
    @Nullable String priceGroup,
    @Nullable UUID quoteId,
    @Nullable UUID mergedInto,
    boolean awaitingReturn,
    List<BillView> bills,
    List<DiscountView> discounts,
    List<OrderLineView> lines) {
  record BillView(UUID id, String label, boolean main, long total, long due) {}

  /**
   * {@code from}: tên bàn đã gọi món, nếu món được dồn từ bàn khác. {@code warrantyMonths} trống là
   * không ghi serial. {@code measured}, {@code measure}, {@code rate}: số cân và giá một kg, trống
   * với món thường. {@code workerId}, {@code workerName}: ai làm dịch vụ này. {@code station}: khu
   * nấu, để in phiếu bếp từng khu. {@code ticket}: đây là vé buffet. {@code listPrice}: món theo
   * vé, giá bán lẻ lúc gọi; trống với món thường. {@code channelListPrice}: giá kênh lúc nhập đơn
   * từ file sàn, để so với {@code unitPrice}. {@code replaced}: vé đã đổi sang loại khác.
   */
  record OrderLineView(
      UUID id,
      UUID roundId,
      @Nullable String station,
      String name,
      List<String> options,
      long unitPrice,
      int quantity,
      long amount,
      @Nullable String note,
      LineStatus status,
      boolean goods,
      boolean wasted,
      @Nullable Integer warrantyMonths,
      Instant sentAt,
      @Nullable UUID giftId,
      @Nullable String from,
      @Nullable Integer measured,
      @Nullable Measure measure,
      @Nullable Long rate,
      boolean service,
      @Nullable UUID workerId,
      @Nullable String workerName,
      boolean ticket,
      @Nullable Long listPrice,
      @Nullable Long channelListPrice,
      boolean replaced,
      @Nullable PendingCancel pendingCancel) {}

  /**
   * @param lineId món được tặng; null là giảm toàn đơn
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
