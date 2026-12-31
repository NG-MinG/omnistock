package vn.omnistock.tenancy;

import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Phạm vi dữ liệu của luồng xử lý hiện tại: một cửa hàng, hoặc (khi chưa chọn cửa hàng) một người
 * dùng xem danh sách cửa hàng của mình, hoặc người vận hành xem danh sách mọi cửa hàng. Dùng
 * ScopedValue nên giá trị tự mất khi ra khỏi phạm vi, không thể rò sang request sau như ThreadLocal
 * quên dọn.
 */
public final class TenantContext {
  private static final ScopedValue<UUID> TENANT = ScopedValue.newInstance();
  private static final ScopedValue<Integer> DAY_CLOSES_AT = ScopedValue.newInstance();
  private static final ScopedValue<UUID> USER = ScopedValue.newInstance();
  private static final ScopedValue<UUID> OPERATOR = ScopedValue.newInstance();

  /** Giờ chốt ngày khi cửa hàng chưa đổi. */
  public static final int DAY_CLOSES_AT_STANDARD = 4;

  private TenantContext() {}

  public static Optional<UUID> current() {
    return TENANT.isBound() ? Optional.of(TENANT.get()) : Optional.empty();
  }

  /** Cửa hàng này chốt ngày lúc mấy giờ sáng (docs/specs/TEN-9-cau-hinh). */
  public static int dayClosesAt() {
    return DAY_CLOSES_AT.isBound() ? DAY_CLOSES_AT.get() : DAY_CLOSES_AT_STANDARD;
  }

  public static Optional<UUID> currentUser() {
    return USER.isBound() ? Optional.of(USER.get()) : Optional.empty();
  }

  public static Optional<UUID> currentOperator() {
    return OPERATOR.isBound() ? Optional.of(OPERATOR.get()) : Optional.empty();
  }

  public static <T, X extends Throwable> T callAs(
      UUID tenantId, ScopedValue.CallableOp<? extends T, X> work) throws X {
    return call(TENANT, tenantId, work);
  }

  /** Cho request của nhân viên và khách: mọi ngày kinh doanh trong đó tính theo giờ chốt này. */
  public static <T, X extends Throwable> T callAs(
      UUID tenantId, int dayClosesAt, ScopedValue.CallableOp<? extends T, X> work) throws X {
    return ScopedValue.where(DAY_CLOSES_AT, dayClosesAt)
        .call(() -> TenantContext.<T, X>callAs(tenantId, work));
  }

  /** Chỉ để đọc danh sách cửa hàng của một người. Xem policy own_memberships trong V2. */
  public static <T, X extends Throwable> T callAsUser(
      UUID userId, ScopedValue.CallableOp<? extends T, X> work) throws X {
    return call(USER, userId, work);
  }

  /** Chỉ để người vận hành đọc danh sách cửa hàng. Xem policy platform_tenants trong V13. */
  public static <T, X extends Throwable> T callAsOperator(
      UUID operatorId, ScopedValue.CallableOp<? extends T, X> work) throws X {
    return call(OPERATOR, operatorId, work);
  }

  private static <T, X extends Throwable> T call(
      ScopedValue<UUID> key, UUID value, ScopedValue.CallableOp<? extends T, X> work) throws X {
    // Database nhận phạm vi lúc mở transaction; đổi giữa chừng sẽ khiến hai bên lệch nhau.
    if (TransactionSynchronizationManager.isActualTransactionActive()) {
      throw new IllegalStateException("Không được đổi tenant khi transaction đang mở");
    }
    return ScopedValue.where(key, value).call(work);
  }
}
