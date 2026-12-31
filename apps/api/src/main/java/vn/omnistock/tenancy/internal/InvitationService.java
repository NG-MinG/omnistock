package vn.omnistock.tenancy.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.TenantContext;

@Service
@RequiredArgsConstructor
class InvitationService {
  private static final SecureRandom RANDOM = new SecureRandom();

  /** Mã chỉ trả về một lần. Mất thì mời lại; lời mời cũ tự hết hiệu lực. */
  record Issued(String code, Instant expiresAt) {}

  private final InvitationRepository invitations;
  private final MembershipRepository memberships;
  private final TenantRepository tenants;
  private final SetupProgress progress;
  private final ShopRoleService shopRoles;
  private final StaffDirectory staff;
  private final PlanLimits limits;
  private final AuditLog audit;
  private final TransactionTemplate transaction;
  private final TenancyProperties properties;

  @Transactional
  public Issued invite(
      CurrentUser user,
      String email,
      @Nullable String name,
      Role asked,
      @Nullable UUID shopRoleId,
      Set<UUID> storeIds) {
    user.requireRight(Right.STAFF);
    var shopRole = shopRoles.lockUsable(shopRoleId);
    var role = shopRole == null ? asked : shopRole.main();
    if (!user.role().canManage(role) || !user.canAccessAllStores(storeIds)) {
      throw new AccessDeniedException("Không được mời vai trò hoặc chi nhánh này");
    }
    StaffRules.checkStores(role, storeIds);
    requireRealShop(user);
    limits.requireRoomForStaff(user.tenantId(), Identity.normalize(email));
    return issue(
        user.tenantId(),
        user.userId(),
        email,
        StaffRules.cleanName(name),
        role,
        shopRoleId,
        storeIds);
  }

  /** Lời mời chưa nhận mà người này quản lý được (docs/specs/TEN-14). */
  @Transactional(readOnly = true)
  public List<PendingInvitation> pending(CurrentUser user) {
    requireStaffManager(user);
    var now = Instant.now();
    var found = invitations.findPending().stream().filter(i -> canManage(user, i)).toList();
    var names = staff.displayNames(found.stream().map(Invitation::createdBy).toList());
    return found.stream()
        .map(i ->
            new PendingInvitation(
                i.id(),
                i.email(),
                i.name(),
                i.role(),
                i.shopRoleId(),
                i.storeIds(),
                names.get(i.createdBy()),
                i.expiresAt(),
                !i.expiresAt().isAfter(now)))
        .toList();
  }

  /** Mã cũ không đọc lại được nên phải sinh mã mới; mã cũ hết hiệu lực ngay. */
  @Transactional
  public Issued renew(CurrentUser user, UUID id) {
    requireStaffManager(user);
    requireRealShop(user);
    var addressee =
        invitations
            .findAddressee(id)
            .filter(a -> canManage(user, a.role(), invitations.findStoreIds(id)))
            .orElseThrow(BusinessException::notFound);
    // Cùng thứ tự khóa với invite: vai trò riêng, cửa hàng, rồi mới tới lời mời.
    if (addressee.shopRoleId() != null && !shopRoles.lockIfUsable(addressee.shopRoleId())) {
      throw BusinessException.conflict(
          "ROLE_STOPPED", "Vai trò này đã ngừng dùng. Hủy lời mời rồi mời lại");
    }
    limits.requireRoomForStaff(user.tenantId(), addressee.email());
    var invitation = invitations.findAndLockById(id).orElseThrow(BusinessException::notFound);
    if (invitation.accepted()) {
      throw used();
    }
    if (invitation.revoked()) {
      throw gone();
    }
    return issue(
        user.tenantId(),
        user.userId(),
        invitation.email(),
        invitation.name(),
        invitation.role(),
        invitation.shopRoleId(),
        invitation.storeIds(),
        id);
  }

  @Transactional
  public void revoke(CurrentUser user, UUID id) {
    requireStaffManager(user);
    var invitation =
        invitations
            .findAndLockById(id)
            .filter(i -> canManage(user, i))
            .orElseThrow(BusinessException::notFound);
    if (invitation.accepted()) {
      throw used();
    }
    if (invitation.revoked()) {
      // Đã thay bằng liên kết khác thì không được báo là xong: liên kết kia vẫn dùng được.
      if (invitations.isPending(invitation.email())) {
        throw gone();
      }
      return;
    }
    invitation.revoke(Instant.now());
    audit.record(
        user.userId(),
        "INVITATION_REVOKED",
        Map.of("invitation", id, "email", invitation.email(), "role", invitation.role()));
  }

  private static void requireStaffManager(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STAFF);
  }

  private static boolean canManage(CurrentUser user, Invitation invitation) {
    return canManage(user, invitation.role(), invitation.storeIds());
  }

  private static boolean canManage(CurrentUser user, Role role, Collection<UUID> storeIds) {
    return user.role().canManage(role) && user.canAccessAllStores(storeIds);
  }

  private void requireRealShop(CurrentUser user) {
    if (tenants.findTrainingOf(user.tenantId()).isPresent()) {
      throw BusinessException.conflict(
          "TRAINING_SHOP",
          "Đang ở cửa hàng tập huấn. Mời ở cửa hàng thật rồi làm mới cửa hàng tập huấn");
    }
  }

  private static BusinessException used() {
    return BusinessException.conflict("INVITATION_USED", "Người này vừa nhận lời mời");
  }

  private static BusinessException gone() {
    return BusinessException.conflict(
        "INVITATION_GONE", "Lời mời này vừa bị hủy hoặc đã có liên kết mới, hãy tải lại");
  }

  /** Lời mời làm chủ của cửa hàng chưa có chủ, thay cho mọi lời mời làm chủ trước đó. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Issued issueFirstOwner(UUID tenantId, UUID actorId, String email) {
    invitations.revokePendingOwners(Instant.now());
    return issue(tenantId, actorId, email, null, Role.OWNER, null, List.of());
  }

  /** Không kiểm quyền: nơi gọi phải kiểm trước. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Issued issue(
      UUID tenantId,
      UUID actorId,
      String rawEmail,
      @Nullable String name,
      Role role,
      @Nullable UUID shopRoleId,
      Collection<UUID> storeIds) {
    return issue(tenantId, actorId, rawEmail, name, role, shopRoleId, storeIds, null);
  }

  private Issued issue(
      UUID tenantId,
      UUID actorId,
      String rawEmail,
      @Nullable String name,
      Role role,
      @Nullable UUID shopRoleId,
      Collection<UUID> storeIds,
      @Nullable UUID replaces) {
    var email = Identity.normalize(rawEmail);
    var secret = new byte[32];
    RANDOM.nextBytes(secret);
    // Mã chứa tenant để biết mở phạm vi nào; phần bí mật vẫn quyết định tất cả.
    var code = tenantId + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
    var now = Instant.now();
    var expiresAt = now.plus(properties.invitationLifetime());
    var invitation =
        new Invitation(email, name, role, shopRoleId, storeIds, hash(code), expiresAt, actorId);
    invitations.revokePending(email, now);
    invitations.save(invitation);
    var details = new HashMap<String, Object>();
    details.put("invitation", invitation.id());
    details.put("email", email);
    details.put("role", role);
    details.put("stores", storeIds);
    if (replaces != null) {
      details.put("replaces", replaces);
    }
    audit.record(actorId, "MEMBER_INVITED", details);
    return new Issued(code, expiresAt);
  }

  /** Mọi lý do từ chối trả về giống nhau, để không dò được email nào đã được mời. */
  UUID accept(Identity identity, String code) {
    UUID tenantId;
    try {
      tenantId = UUID.fromString(code.substring(0, Math.max(0, code.indexOf('.'))));
    } catch (IllegalArgumentException e) {
      throw invalid();
    }
    var email = identity.verifiedEmail();
    if (email == null) {
      throw invalid();
    }
    TenantContext.<Void, RuntimeException>callAs(
        tenantId,
        () -> {
          transaction.executeWithoutResult(s -> acceptInTenant(identity, email, code));
          return null;
        });
    return tenantId;
  }

  private void acceptInTenant(Identity identity, String email, String code) {
    var userId = identity.userId();
    var now = Instant.now();
    // Khóa vai trò riêng trước lời mời, như lúc mời và lúc tạo lại, để hai bên không chờ nhau.
    var invitedRole = invitations.findShopRoleId(hash(code)).orElse(null);
    if (invitedRole != null) {
      shopRoles.lockIfUsable(invitedRole);
    }
    var invitation =
        invitations.lockUsable(hash(code), email, now).orElseThrow(InvitationService::invalid);
    if (invitation.role() == Role.OWNER && !identity.secondFactor()) {
      throw BusinessException.secondFactorRequired();
    }
    // Vai trò có thể đã sửa sau khi mời: nhận bản đang dùng.
    var shopRole = shopRoles.lockUsable(invitation.shopRoleId());
    var role = shopRole == null ? invitation.role() : shopRole.main();
    invitation.accept(now);
    var membership =
        memberships.findAndLockByUserId(userId).orElseGet(() -> new Membership(userId));
    if (membership.active()) {
      // Người đang làm việc muốn đổi vai trò thì phải qua màn phân quyền, không qua lời mời.
      throw BusinessException.conflict("ALREADY_MEMBER", "Bạn đã là nhân viên của cửa hàng này");
    }
    membership.activate(
        email, invitation.name(), role, invitation.shopRoleId(), invitation.storeIds());
    memberships.save(membership);
    progress.reached(
        invitation.role() == Role.OWNER
            ? SetupProgress.Step.OWNER_JOINED
            : SetupProgress.Step.STAFF_JOINED);
    audit.record(
        userId, "INVITATION_ACCEPTED", Map.of("invitation", invitation.id(), "role", role));
  }

  private static BusinessException invalid() {
    return BusinessException.notFound(
        "INVITATION_INVALID", "Lời mời không hợp lệ, đã dùng hoặc đã hết hạn");
  }

  private static byte[] hash(String code) {
    try {
      return MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
