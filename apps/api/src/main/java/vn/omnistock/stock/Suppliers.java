package vn.omnistock.stock;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/** Nhà cung cấp, cho module giữ tiền mặt. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface Suppliers {
  /** Còn mua bán với nhà cung cấp này không. */
  boolean isActive(UUID supplierId);

  Map<UUID, String> names(Collection<UUID> supplierIds);

  /** Tiền trong két đã trả và đã được duyệt: bớt nợ. Chạy trong transaction duyệt chi. */
  void paidFromDrawer(UUID storeId, UUID supplierId, UUID movementId, long amount, UUID payerId);
}
