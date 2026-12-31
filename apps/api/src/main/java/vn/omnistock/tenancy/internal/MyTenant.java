package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;

/**
 * @param roleName tên vai trò riêng, trống là vai trò có sẵn (TEN-11)
 * @param roles mọi việc gốc; {@code role} là việc đứng đầu
 * @param denied quyền chủ quán đã bớt
 * @param suspended quán đang bị Omnistock tạm khóa, vào cũng không làm được gì (TEN-5)
 * @param planState gói cước (TEN-4); nhân viên chỉ thấy khi đã khóa mềm
 * @param trainingEndsAt có giá trị là quán tập huấn, tự đóng lúc này (TEN-5)
 * @param line ngành cụ thể, trống là chưa chọn (TEN-8)
 * @param dayClosesAt giờ sáng quán chốt ngày kinh doanh (TEN-9)
 * @param supportUntil người này không làm ở quán, chỉ được vào xem tới lúc này (PAR-2)
 */
record MyTenant(
    UUID id,
    Tenant.Kind kind,
    String name,
    @Nullable UUID logoId,
    Tenant.Trade trade,
    @Nullable BusinessLine line,
    int dayClosesAt,
    Role role,
    @Nullable String roleName,
    Set<Role> roles,
    Set<Right> denied,
    boolean suspended,
    @Nullable String partnerName,
    Plan.State planState,
    @Nullable LocalDate planEndsOn,
    @Nullable Instant trainingEndsAt,
    @Nullable Instant supportUntil) {

  MyTenant {
    if (role != Role.OWNER && role != Role.MANAGER && planState != Plan.State.READ_ONLY) {
      planState = Plan.State.NONE;
      planEndsOn = null;
    }
  }

  /** Dùng trong câu JPQL ở {@link MembershipRepository#findMyTenants}. */
  MyTenant(
      UUID id,
      Tenant.Kind kind,
      String name,
      @Nullable UUID logoId,
      Tenant.Trade trade,
      @Nullable BusinessLine line,
      int dayClosesAt,
      Role role,
      @Nullable String roleName,
      @Nullable List<String> roles,
      @Nullable List<String> denied,
      boolean suspended,
      @Nullable String partnerName,
      @Nullable LocalDate planEndsOn,
      @Nullable Instant trainingEndsAt) {
    this(
        id,
        kind,
        name,
        logoId,
        trade,
        line,
        dayClosesAt,
        role,
        roleName,
        roles == null ? Set.of(role) : ShopRole.roles(roles),
        denied == null ? Set.of() : ShopRole.denied(denied),
        suspended,
        partnerName,
        Plan.stateOn(planEndsOn, Plan.today()),
        planEndsOn,
        trainingEndsAt,
        null);
  }
}
