package vn.omnistock.payment.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;

final class ChannelViews {
  private ChannelViews() {}

  /**
   * @param account tên sổ: tên sàn hoặc mã đơn vị giao hàng
   * @param courier tên đơn vị giao hàng; trống khi là sàn
   * @param oldest lúc ghi đơn lâu nhất còn chưa được trả
   * @param late lâu hơn mức cửa hàng đặt
   */
  record ChannelAccount(
      String account,
      @Nullable SalesChannel channel,
      @Nullable String courier,
      long orders,
      long owed,
      Instant oldest,
      boolean late) {}

  /**
   * @param owed âm nghĩa là đã đối soát rồi mới hoàn tiền, họ sẽ trừ lần sau
   * @param at lúc ghi thu hộ
   * @param code mã vận đơn
   * @param late chờ lâu hơn mức cửa hàng đặt
   */
  record OwedOrder(
      UUID orderId, String label, @Nullable String code, Instant at, long owed, boolean late) {}

  /** Đơn lâu nhất trước. {@code more}: còn đơn nữa nhưng không liệt kê. */
  record OwedOrders(List<OwedOrder> orders, boolean more) {}

  /**
   * @param fee phần họ giữ lại; âm là họ trả thêm
   * @param reversedBy ai đã hủy lần này, kèm lý do; trống là còn hiệu lực
   */
  record PayoutView(
      UUID id,
      @Nullable SalesChannel channel,
      @Nullable String courier,
      LocalDate paidOn,
      long orders,
      long owed,
      long received,
      long fee,
      @Nullable String note,
      String createdBy,
      Instant createdAt,
      @Nullable String reversedBy,
      @Nullable String reversedFor) {}
}
