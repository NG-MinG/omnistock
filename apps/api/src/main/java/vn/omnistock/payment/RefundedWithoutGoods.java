package vn.omnistock.payment;

import java.util.List;
import java.util.UUID;

/**
 * Vừa hoàn tiền cho một đơn đã đóng mà không có hàng trả về.
 *
 * @param total cộng mọi lần như vậy của đơn này
 * @param people người xin và người duyệt; một người nghĩa là chủ làm một mình
 */
public record RefundedWithoutGoods(UUID storeId, UUID orderId, long total, List<UUID> people) {
  public RefundedWithoutGoods {
    people = List.copyOf(people);
  }
}
