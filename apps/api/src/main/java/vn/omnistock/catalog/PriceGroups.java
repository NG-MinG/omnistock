package vn.omnistock.catalog;

import java.util.UUID;
import vn.omnistock.tenancy.CurrentUser;

/** Nhóm giá của khách (docs/specs/CAT-11), cho module giữ hồ sơ khách. */
public interface PriceGroups {
  /** Xếp khách vào nhóm là đổi giá bán cho khách đó, nên cần cùng quyền. */
  void requireAssigner(CurrentUser user);

  /** Nhóm không có thì từ chối như không tìm thấy. */
  void requireGroup(UUID groupId);
}
