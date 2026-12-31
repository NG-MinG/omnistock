package vn.omnistock.promotion;

import java.util.Optional;
import java.util.UUID;

/** Khách đang gắn với một bill. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface BillMembers {
  Optional<UUID> of(UUID orderId);
}
