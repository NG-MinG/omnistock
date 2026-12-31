package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.VersionedEntity;

/** Vai trò riêng của cửa hàng: vài việc gốc, bớt vài quyền. Quy tắc: docs/specs/TEN-11. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ShopRole extends VersionedEntity {
  @Id private UUID id;
  private String name;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Getter(AccessLevel.NONE)
  private List<String> roles;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Getter(AccessLevel.NONE)
  private List<String> denied;

  private boolean active;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  ShopRole(UUID id) {
    this.id = id;
  }

  void define(String newName, Set<Role> newRoles, Set<Right> newDenied, boolean nowActive) {
    name = newName;
    roles = EnumSet.copyOf(newRoles).stream().map(Role::name).toList();
    denied =
        Right.withDependents(newDenied).stream()
            .filter(r -> r.heldBy(newRoles))
            .map(Right::name)
            .toList();
    active = nowActive;
  }

  Set<Role> roles() {
    return roles(roles);
  }

  Set<Right> denied() {
    return denied(denied);
  }

  /** Đã tắt mọi việc của các việc gốc. */
  boolean doesNothing() {
    var left = EnumSet.allOf(Right.class);
    left.removeAll(denied());
    return left.stream().noneMatch(r -> r.heldBy(roles()));
  }

  /** Việc đứng đầu theo thứ tự khai báo, nên có việc thu ngân thì luôn là thu ngân. */
  Role main() {
    return roles().iterator().next();
  }

  static Set<Role> roles(Collection<String> names) {
    return names.stream()
        .map(Role::valueOf)
        .collect(Collectors.toCollection(() -> EnumSet.noneOf(Role.class)));
  }

  static Set<Right> denied(Collection<String> names) {
    return names.stream()
        .map(Right::valueOf)
        .collect(Collectors.toCollection(() -> EnumSet.noneOf(Right.class)));
  }

  ShopRoleView view(long people) {
    return new ShopRoleView(
        id, name, roles(), denied(), active, people, Objects.requireNonNull(version()));
  }
}
