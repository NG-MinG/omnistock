package vn.omnistock.tenancy.internal;

import java.text.Normalizer;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.Role;

final class StaffRules {
  private StaffRules() {}

  /** Gộp khoảng trắng thừa; trống nghĩa là chưa đặt tên. */
  static @Nullable String cleanName(@Nullable String name) {
    if (name == null) {
      return null;
    }
    var clean = Normalizer.normalize(name, Normalizer.Form.NFC).strip().replaceAll("\\s+", " ");
    return clean.isEmpty() ? null : clean;
  }

  /** Chủ cửa hàng có mọi cửa hàng nên không gán riêng; người khác phải có ít nhất một. */
  static void checkStores(Role role, Set<UUID> storeIds) {
    if ((role == Role.OWNER) != storeIds.isEmpty()) {
      throw BusinessException.invalid(
          "INVALID_STORES",
          role == Role.OWNER
              ? "Chủ cửa hàng không gán chi nhánh riêng"
              : "Phải chọn ít nhất một chi nhánh");
    }
  }
}
