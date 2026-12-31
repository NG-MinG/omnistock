package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.error.BusinessException;

/** Hạn mức của gói (docs/specs/TEN-4 AC7): chỉ chặn thêm mới. Gọi trong transaction. */
@Component
@RequiredArgsConstructor
class PlanLimits {
  private final TenantRepository tenants;
  private final StoreRepository stores;
  private final MembershipRepository memberships;
  private final InvitationRepository invitations;

  void requireRoomForStore(UUID tenantId) {
    // Khóa dòng cửa hàng để hai lần thêm cùng lúc không cùng thấy còn một chỗ.
    tenants
        .findAndLockById(tenantId)
        .ifPresent(
            t -> requireRoom(t.maxStores(), stores.count(), "PLAN_STORE_LIMIT", "chi nhánh"));
  }

  /** Lời mời còn hạn cũng giữ một chỗ, trừ lời mời sắp bị thay của chính email này. */
  void requireRoomForStaff(UUID tenantId, String email) {
    tenants
        .findAndLockById(tenantId)
        .filter(t -> t.maxStaff() != null)
        .ifPresent(t ->
            requireRoom(
                t.maxStaff(),
                memberships.countActive() + invitations.countPendingExcept(email, Instant.now()),
                "PLAN_STAFF_LIMIT",
                "nhân viên"));
  }

  private static void requireRoom(@Nullable Integer max, long used, String code, String what) {
    if (max != null && used >= max) {
      throw BusinessException.conflict(
          code, "Gói đang dùng có tối đa " + max + " " + what + ". Liên hệ Omnistock để nâng gói");
    }
  }
}
