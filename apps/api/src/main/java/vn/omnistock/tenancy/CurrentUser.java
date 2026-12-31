package vn.omnistock.tenancy;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.security.access.AccessDeniedException;

/**
 * Người đang thao tác trong cửa hàng đã chọn. Quyền đọc từ database ở mỗi request.
 *
 * @param role việc gốc đứng đầu; chủ cửa hàng và quản lý luôn chỉ có một
 * @param roles mọi việc gốc của người này (docs/specs/TEN-11). Muốn biết "có làm việc này không"
 *     thì hỏi {@link #is}, đừng so với {@code role}
 * @param denied các quyền chủ cửa hàng đã bớt
 */
public record CurrentUser(
    UUID userId, UUID tenantId, Role role, Set<Role> roles, Set<Right> denied, Set<UUID> storeIds) {
  public CurrentUser {
    roles = Set.copyOf(roles);
    denied = Set.copyOf(denied);
    storeIds = Set.copyOf(storeIds);
  }

  public CurrentUser(UUID userId, UUID tenantId, Role role, Set<UUID> storeIds) {
    this(userId, tenantId, role, Set.of(role), Set.of(), storeIds);
  }

  /** Chủ cửa hàng thấy mọi cửa hàng, kể cả cửa hàng mở sau này. */
  public boolean canAccessStore(UUID storeId) {
    return role == Role.OWNER || storeIds.contains(storeId);
  }

  public boolean canAccessAllStores(Collection<UUID> ids) {
    return ids.stream().allMatch(this::canAccessStore);
  }

  public boolean is(Role... any) {
    return Stream.of(any).anyMatch(roles::contains);
  }

  public boolean has(Right right) {
    return !denied.contains(right);
  }

  public void require(Role... allowed) {
    if (!is(allowed)) {
      throw new AccessDeniedException("Không đủ quyền");
    }
  }

  /** Gọi thêm sau {@link #require}: chỉ chặn phần đã bị bớt. */
  public void requireRight(Right right) {
    if (!has(right)) {
      throw new AccessDeniedException("Chủ cửa hàng đã bớt quyền này");
    }
  }

  /** Như {@link #requireRight}, cho phần dùng chung của nhiều việc: bị tắt hết mới chặn. */
  public void requireAnyRight(Right... any) {
    if (Stream.of(any).noneMatch(this::has)) {
      throw new AccessDeniedException("Chủ cửa hàng đã bớt quyền này");
    }
  }
}
