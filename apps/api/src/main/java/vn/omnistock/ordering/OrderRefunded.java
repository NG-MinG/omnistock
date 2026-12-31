package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Vừa hoàn tiền hoặc nhận lại hàng của đơn đã hoàn tất, đang giữ khóa đơn.
 *
 * @param refunded tổng đã hoàn từ trước tới giờ, trong {@code total} khách đã trả
 * @param goodsBack giá trước giảm của mọi hàng đã trả, trong {@code goods} đã bán; 0 nếu lần này
 *     chỉ hoàn tiền
 * @param kept tiền thực trả của phần khách còn giữ, sau mọi phiếu trả hàng đã duyệt
 * @param refundedAlone trong {@code refunded}, phần hoàn không theo phiếu trả hàng nào
 */
public record OrderRefunded(
    UUID storeId,
    UUID orderId,
    UUID sourceId,
    UUID approvedBy,
    long refunded,
    long total,
    long goodsBack,
    long goods,
    List<PaidItem> kept,
    long refundedAlone) {
  public OrderRefunded {
    kept = List.copyOf(kept);
  }
}
