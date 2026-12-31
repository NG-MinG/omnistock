package vn.omnistock.tenancy;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import vn.omnistock.error.BusinessException;

/** Cho module khác hỏi về nhân viên mà không đọc bảng của tenancy. */
public interface StaffDirectory {
  /**
   * Tên để hiện trong cửa hàng: tên cửa hàng đã đặt, chưa đặt thì phần trước @ của email. Hai người
   * trùng tên thì kèm cả email. Người không còn trong cửa hàng vẫn có tên.
   */
  Map<UUID, String> displayNames(Collection<UUID> userIds);

  /** {@code roles}: mọi việc gốc của người này, {@code role} là việc đứng đầu. */
  record Colleague(UUID userId, String name, Role role, Set<Role> roles) {}

  /** Người đang làm và được vào cửa hàng này, theo tên. */
  List<Colleague> workingAt(UUID storeId);

  /**
   * Cửa hàng chỉ có một chủ và không có quản lý nào đang làm: ngoại lệ duy nhất được tự duyệt việc
   * của mình (docs/08, mục 9).
   */
  boolean runsShopAlone(CurrentUser user);

  /** Người xin không tự duyệt. */
  default void requireNotOwnRequest(CurrentUser user, UUID requestedBy) {
    if (user.userId().equals(requestedBy) && !runsShopAlone(user)) {
      throw BusinessException.conflict("OWN_REQUEST", "Bạn là người yêu cầu, cần người khác duyệt");
    }
  }
}
