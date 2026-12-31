package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Một khách vừa mua thêm một bill theo giá nhóm trong cùng ngày kinh doanh ở cùng cửa hàng. Không
 * tính chuyến giao của báo giá và bill chủ cửa hàng tự lập.
 *
 * @param bills số bill như vậy trong ngày
 * @param saved tổng tiền các bill đó rẻ hơn giá thường
 * @param people những người đã lập các bill đó
 */
public record GroupPriceOften(
    UUID storeId, UUID customerId, int bills, long saved, List<UUID> people) {
  public GroupPriceOften {
    people = List.copyOf(people);
  }
}
