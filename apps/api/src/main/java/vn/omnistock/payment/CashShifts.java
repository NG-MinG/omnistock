package vn.omnistock.payment;

import java.util.List;
import java.util.UUID;

/** Ca thu ngân cho module khác. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface CashShifts {
  /** Chênh lệch của các ca đã đóng gần nhất, mới nhất trước. */
  List<Long> recentDifferences(UUID storeId, UUID cashierId, int count);
}
