package vn.omnistock.promotion;

import java.util.List;
import java.util.UUID;

/**
 * Một khách vừa tích điểm thêm lần nữa trong cùng ngày kinh doanh ở cùng cửa hàng.
 *
 * @param bills số bill đã tích trong ngày
 * @param spent tổng tiền mặt hàng của các bill đó
 * @param people những người đã gắn khách này vào bill
 */
public record PointsEarnedOften(
    UUID storeId, UUID customerId, int bills, long spent, List<UUID> people) {
  public PointsEarnedOften {
    people = List.copyOf(people);
  }
}
