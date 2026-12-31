package vn.omnistock.tenancy;

/** Việc nhạy cảm chờ người thứ hai quyết. Đã quyết thì không đổi lại. */
public enum ApprovalStatus {
  PENDING,
  APPROVED,
  REJECTED;

  public static ApprovalStatus of(boolean approve) {
    return approve ? APPROVED : REJECTED;
  }
}
