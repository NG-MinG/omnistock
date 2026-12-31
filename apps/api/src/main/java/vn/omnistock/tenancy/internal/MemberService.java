package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffPhotos;
import vn.omnistock.tenancy.TenantContext;

@Service
@RequiredArgsConstructor
class MemberService implements StaffPhotos {
  private final MembershipRepository memberships;
  private final ShopRoleService shopRoles;
  private final SupportAccess support;
  private final AuditLog audit;

  /** Các cửa hàng một người đang làm. Không mở transaction ở đây: phạm vi phải đặt trước. */
  List<MyTenant> tenantsOf(Identity identity) {
    var mine =
        TenantContext.<List<MyTenant>, RuntimeException>callAsUser(
            identity.userId(), memberships::findMyTenants);
    var supported = support.shopsOpenTo(mine);
    return supported.isEmpty() ? mine : Stream.concat(mine.stream(), supported.stream()).toList();
  }

  @Transactional(readOnly = true)
  public List<Member> list(CurrentUser user) {
    if (user.role() != Role.OWNER && user.role() != Role.MANAGER) {
      throw new AccessDeniedException("Không được xem danh sách nhân viên");
    }
    user.requireRight(Right.STAFF);
    return memberships.findAllByOrderByEmailAscUserIdAsc().stream()
        .map(Membership::view)
        .filter(m -> user.role() == Role.OWNER || canManage(user, m))
        .toList();
  }

  /** {@code shopRoleId} có giá trị thì {@code asked} không dùng tới. */
  @Transactional
  public void changeAccess(
      CurrentUser user, UUID userId, Role asked, @Nullable UUID shopRoleId, Set<UUID> storeIds) {
    var shopRole = shopRoles.lockUsable(shopRoleId);
    var role = shopRole == null ? asked : shopRole.main();
    var owners = memberships.lockActiveOwners();
    var membership = manageable(user, userId);
    var member = membership.view();
    if (!user.role().canManage(role) || !user.canAccessAllStores(storeIds)) {
      throw new AccessDeniedException("Không được giao vai trò hoặc chi nhánh này");
    }
    StaffRules.checkStores(role, storeIds);
    if (role != Role.OWNER) {
      keepOneOwner(owners, userId);
    }
    if (member.role() == role
        && Objects.equals(member.shopRoleId(), shopRoleId)
        && member.storeIds().equals(storeIds)) {
      return;
    }
    membership.assign(role, shopRoleId, storeIds);
    audit.record(
        user.userId(),
        "MEMBER_ACCESS_CHANGED",
        Map.of(
            "user", userId,
            "from", access(member.role(), member.shopRoleId(), member.storeIds()),
            "to", access(role, shopRoleId, storeIds)));
  }

  private static Map<String, Object> access(
      Role role, @Nullable UUID shopRoleId, Set<UUID> storeIds) {
    return shopRoleId == null
        ? Map.of("role", role, "stores", storeIds)
        : Map.of("role", role, "shopRole", shopRoleId, "stores", storeIds);
  }

  /** Tên hiện ở mọi chỗ quy trách nhiệm, nên đổi tên phải để lại tên cũ trong nhật ký. */
  @Transactional
  public void rename(CurrentUser user, UUID userId, @Nullable String name) {
    var member = manageable(user, userId);
    var before = member.name();
    var after = StaffRules.cleanName(name);
    if (Objects.equals(before, after)) {
      return;
    }
    member.rename(after);
    audit.record(
        user.userId(),
        "MEMBER_RENAMED",
        Map.of("user", userId, "from", orEmpty(before), "to", orEmpty(after)));
  }

  @Transactional
  public void changeProfile(CurrentUser user, UUID userId, MemberProfile typed) {
    var member = manageable(user, userId);
    var before = member.profile();
    var after = typed.cleaned();
    if (before.equals(after)) {
      return;
    }
    if (!member.active()) {
      throw BusinessException.conflict("MEMBER_DISABLED", "Người này đã ngừng quyền");
    }
    member.changeProfile(after);
    audit.record(
        user.userId(),
        "MEMBER_PROFILE_CHANGED",
        Map.of("user", userId, "fields", audit.changedFields(before, after)));
  }

  private static String orEmpty(@Nullable String name) {
    return name == null ? "" : name;
  }

  @Override
  @Transactional(readOnly = true)
  public void requireManageable(CurrentUser user, UUID userId) {
    visible(user, userId);
  }

  @Override
  @Transactional(readOnly = true)
  public @Nullable UUID find(CurrentUser user, UUID userId) {
    return visible(user, userId).photoId();
  }

  /** Nhật ký chỉ ghi có đổi hay bỏ: mã ảnh không giúp gì cho việc quy trách nhiệm. */
  @Override
  @Transactional
  public void change(CurrentUser user, UUID userId, @Nullable UUID photoId) {
    var member = manageable(user, userId);
    if (Objects.equals(member.photoId(), photoId)) {
      return;
    }
    if (!member.active()) {
      throw BusinessException.conflict("MEMBER_DISABLED", "Người này đã ngừng quyền");
    }
    member.changePhoto(photoId);
    audit.record(
        user.userId(), "MEMBER_PHOTO_CHANGED", Map.of("user", userId, "removed", photoId == null));
  }

  @Transactional
  public void disable(CurrentUser user, UUID userId) {
    var owners = memberships.lockActiveOwners();
    var member = manageable(user, userId);
    if (!member.active()) {
      return;
    }
    keepOneOwner(owners, userId);
    member.disable();
    audit.record(user.userId(), "MEMBER_DISABLED", Map.of("user", userId, "role", member.role()));
  }

  private Membership visible(CurrentUser user, UUID userId) {
    return memberships
        .findById(userId)
        .filter(m -> canManage(user, m.view()))
        .orElseThrow(BusinessException::notFound);
  }

  private Membership manageable(CurrentUser user, UUID userId) {
    return memberships
        .findAndLockByUserId(userId)
        .filter(m -> canManage(user, m.view()))
        .orElseThrow(BusinessException::notFound);
  }

  /** Quản lý chỉ đụng tới nhân viên mà MỌI cửa hàng của người đó đều do mình phụ trách. */
  private static boolean canManage(CurrentUser user, Member member) {
    return user.has(Right.STAFF)
        && user.role().canManage(member.role())
        && user.canAccessAllStores(member.storeIds());
  }

  private static void keepOneOwner(List<Membership> owners, UUID leaving) {
    if (owners.size() == 1 && owners.getFirst().userId().equals(leaving)) {
      throw BusinessException.conflict("LAST_OWNER", "Cửa hàng phải còn ít nhất một chủ cửa hàng");
    }
  }
}
