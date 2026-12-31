package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;

/** Quy tắc: docs/specs/TEN-11-vai-tro-rieng. */
@Service
@RequiredArgsConstructor
class ShopRoleService {
  private static final int MOST = 20;

  private final ShopRoleRepository roles;
  private final MembershipRepository memberships;
  private final InvitationRepository invitations;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<ShopRoleView> list(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    var people =
        memberships.findAll().stream()
            .filter(m -> m.active() && m.shopRoleId() != null)
            .collect(
                Collectors.groupingBy(
                    m -> Objects.requireNonNull(m.shopRoleId()), Collectors.counting()));
    return roles.findAll().stream()
        .map(r -> r.view(people.getOrDefault(r.id(), 0L)))
        .sorted(Comparator.comparing(ShopRoleView::name).thenComparing(ShopRoleView::id))
        .toList();
  }

  @Transactional
  public ShopRoleView save(
      CurrentUser user,
      UUID id,
      String rawName,
      Set<Role> wanted,
      Set<Right> denied,
      boolean active,
      @Nullable Integer version) {
    user.require(Role.OWNER);
    var name = Objects.requireNonNullElse(StaffRules.cleanName(rawName), "");
    if (name.isEmpty()
        || wanted.isEmpty()
        || wanted.contains(Role.OWNER)
        || (wanted.contains(Role.MANAGER) && wanted.size() > 1)) {
      throw BusinessException.invalid(
          "INVALID_ROLE", "Đặt tên và chọn ít nhất một việc; Quản lý không gộp với việc khác");
    }
    var existing = roles.findAndLockById(id);
    var role = existing.orElseGet(() -> new ShopRole(id));
    long people = memberships.countHolding(id);
    @Nullable ShopRoleView before = existing.map(r -> r.view(people)).orElse(null);
    var asked = new ShopRole(id);
    asked.define(name, wanted, denied, active);
    if (asked.doesNothing()) {
      throw BusinessException.invalid("INVALID_ROLE", "Để lại ít nhất một việc cho vai trò này");
    }
    if (before != null) {
      if (before.name().equals(name)
          && before.roles().equals(asked.roles())
          && before.denied().equals(asked.denied())
          && before.active() == active) {
        return before;
      }
      if (!Objects.equals(before.version(), version)) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa mục này, hãy tải lại");
      }
    }
    if (active) {
      if (roles.isNameTaken(id, name)) {
        throw BusinessException.conflict("ROLE_NAME_TAKEN", "Đã có vai trò mang tên này");
      }
      if ((before == null || !before.active()) && roles.countByActiveTrue() >= MOST) {
        throw BusinessException.conflict("TOO_MANY_ROLES", "Tối đa " + MOST + " vai trò riêng");
      }
    } else if (people > 0 || invitations.isRolePending(id, Instant.now())) {
      throw BusinessException.conflict(
          "ROLE_IN_USE", "Còn người giữ hoặc đang được mời vai trò này, hãy đổi cho họ trước");
    }
    role.define(name, wanted, denied, active);
    roles.saveAndFlush(role);
    if (before != null && !before.roles().equals(role.roles())) {
      memberships.moveHolders(id, role.main());
    }
    audit.record(
        user.userId(),
        before == null ? "SHOP_ROLE_CREATED" : "SHOP_ROLE_CHANGED",
        before == null
            ? Map.of("id", id, "to", described(role))
            : Map.of("id", id, "from", described(before), "to", described(role)));
    return role.view(people);
  }

  /** Vai trò riêng sắp giao, đã khóa. Gọi trước khi khóa bất cứ nhân viên nào. */
  @Transactional(propagation = Propagation.MANDATORY)
  public @Nullable ShopRole lockUsable(@Nullable UUID id) {
    return id == null
        ? null
        : roles
            .findAndLockById(id)
            .filter(ShopRole::active)
            .orElseThrow(BusinessException::notFound);
  }

  /** Như {@link #lockUsable}, cho nơi tự trả lời khi vai trò đã ngừng. */
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean lockIfUsable(UUID id) {
    return roles.findAndLockById(id).filter(ShopRole::active).isPresent();
  }

  private static Map<String, Object> described(ShopRole r) {
    return described(r.view(0));
  }

  private static Map<String, Object> described(ShopRoleView r) {
    return Map.of("name", r.name(), "roles", r.roles(), "denied", r.denied(), "active", r.active());
  }
}
