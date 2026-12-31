package vn.omnistock.tenancy;

public enum Role {
  OWNER,
  MANAGER,
  CASHIER,
  /** Bán hàng, nhận đơn nhưng không giữ tiền. */
  SELLER,
  WAREHOUSE,
  /** Chỉ thấy đơn giao cho mình (docs/specs/ORD-3). */
  DRIVER;

  /** Quản lý chỉ được giao và ngừng các vai trò dưới mình. */
  public boolean canManage(Role other) {
    return this == OWNER || (this == MANAGER && other != OWNER && other != MANAGER);
  }
}
