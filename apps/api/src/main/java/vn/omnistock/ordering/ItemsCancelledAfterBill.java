package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Vừa duyệt hủy một mặt hàng của đơn đã in tạm tính.
 *
 * @param people mọi người từng xin hoặc duyệt các lần hủy đó, không trùng
 * @param cancelledTotal tổng giá trị đã hủy của cả đơn kể từ lần in đầu tiên
 */
public record ItemsCancelledAfterBill(
    UUID storeId, UUID orderId, List<UUID> people, long cancelledTotal) {
  public ItemsCancelledAfterBill {
    people = List.copyOf(people);
  }
}
