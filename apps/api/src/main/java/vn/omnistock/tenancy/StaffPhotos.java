package vn.omnistock.tenancy;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Nhân viên nào đang gắn ảnh nào (docs/specs/TEN-7). Chỉ người quản lý được nhân viên đó mới dùng
 * được; với người khác thì coi như không có nhân viên này.
 */
public interface StaffPhotos {
  void requireManageable(CurrentUser user, UUID userId);

  /** {@code null} khi chưa có ảnh. */
  @Nullable UUID find(CurrentUser user, UUID userId);

  /** {@code null} là bỏ ảnh. */
  void change(CurrentUser user, UUID userId, @Nullable UUID photoId);
}
