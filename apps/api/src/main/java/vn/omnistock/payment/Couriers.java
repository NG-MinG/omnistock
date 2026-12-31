package vn.omnistock.payment;

import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.CurrentUser;

/** Đơn vị giao hàng ngoài, cho module giao hàng. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface Couriers {
  /** Mã vận đơn hợp lệ, trước {@link #clean}. */
  String CODE = "[A-Za-z0-9._-]{3,40}";

  /** Cùng một mã gõ hoa hay thường là một. */
  static @Nullable String clean(@Nullable String code) {
    return code == null ? null : code.toUpperCase(Locale.ROOT);
  }

  Map<UUID, String> names(Collection<UUID> courierIds);

  /** Từ chối đơn vị không có hoặc đã ngừng dùng, và mã vận đơn đã thuộc về đơn khác. */
  void requireUsable(UUID courierId, @Nullable String code, UUID orderId);

  /**
   * Khách đã nhận hàng, đơn vị giao hàng đang giữ tiền: ghi phần còn thiếu của bill vào sổ nợ của
   * họ. Không còn thiếu thì không ghi gì. Người ghi phải đang mở ca.
   */
  void collected(
      CurrentUser user, UUID storeId, UUID orderId, UUID courierId, @Nullable String code);
}
