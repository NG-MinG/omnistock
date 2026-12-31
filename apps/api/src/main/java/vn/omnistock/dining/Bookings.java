package vn.omnistock.dining;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Lịch đặt bàn, cho module khác gắn vào. */
public interface Bookings {
  boolean exists(UUID storeId, UUID bookingId);

  /** Những đơn không phải bill của lượt khách đã đặt; khách chưa nhận bàn thì là mọi đơn. */
  List<UUID> ordersOfOthers(UUID storeId, UUID bookingId, Collection<UUID> orderIds);
}
