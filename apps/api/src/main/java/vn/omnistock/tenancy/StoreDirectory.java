package vn.omnistock.tenancy;

import java.util.Map;
import java.util.UUID;
import vn.omnistock.error.BusinessException;

/** Cho module khác hỏi về cửa hàng mà không đọc bảng của tenancy. */
public interface StoreDirectory {
  /** Cửa hàng có thật và người này được vào. Hai lý do sai trả về như nhau để không lộ ID. */
  boolean canAccess(CurrentUser user, UUID storeId);

  boolean canAccessAll(CurrentUser user);

  /** Tên mọi cửa hàng của cửa hàng. */
  Map<UUID, String> names();

  /** Nơi gọi đã biết cửa hàng này có thật. */
  StoreSign signForGuests(UUID storeId);

  default void requireAccess(CurrentUser user, UUID storeId) {
    if (!canAccess(user, storeId)) {
      throw BusinessException.notFound();
    }
  }
}
