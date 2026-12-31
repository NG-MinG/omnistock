package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Người không phải chủ cửa hàng vừa duyệt một khoản giảm cho đơn đã in tạm tính.
 *
 * @param orderId đơn bị giảm
 * @param people mọi người từng xin hoặc duyệt các khoản giảm sau khi in, không trùng
 * @param reducedTotal đơn đã giảm thêm bao nhiêu kể từ lần in đầu tiên
 */
public record BillReducedAfterPrint(
    UUID storeId, UUID orderId, List<UUID> people, long reducedTotal) {
  public BillReducedAfterPrint {
    people = List.copyOf(people);
  }
}
