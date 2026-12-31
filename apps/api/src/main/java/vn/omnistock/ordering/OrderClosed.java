package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Bill vừa đóng, đang giữ khóa đơn. Không phát khi bill được dồn sang bill khác.
 *
 * @param completed false là đơn hủy: không còn mặt hàng nào tính tiền
 * @param net tiền mặt hàng sau mọi khoản giảm, không gồm phí dịch vụ và phụ thu
 * @param items {@code net} chia theo mặt hàng
 * @param benefits voucher, điểm đang áp cho bill và số tiền từng khoản đã giảm thật
 */
public record OrderClosed(
    UUID storeId,
    UUID orderId,
    UUID closedBy,
    boolean completed,
    long net,
    List<PaidItem> items,
    List<Benefit> benefits) {
  public record Benefit(UUID id, long value) {}

  public OrderClosed {
    items = List.copyOf(items);
    benefits = List.copyOf(benefits);
  }
}
