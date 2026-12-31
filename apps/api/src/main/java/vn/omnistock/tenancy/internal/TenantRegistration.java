package vn.omnistock.tenancy.internal;

import java.util.HashMap;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.TenantContext;

/**
 * Người vận hành hoặc đại lý mở quán; người vận hành mở đại lý. Không có đường nào ở đây đọc dữ
 * liệu bán hàng của quán.
 */
@Service
@RequiredArgsConstructor
class TenantRegistration {
  private static final String TAX_CODE_CONSTRAINT = "tenant_kind_tax_code";

  /** {@code storeName} trống khi mở đại lý: đại lý không có cửa hàng. */
  record NewTenant(
      UUID id,
      Tenant.Kind kind,
      String name,
      String taxCode,
      String ownerEmail,
      @Nullable String storeName,
      Tenant.Trade trade,
      @Nullable BusinessLine line,
      @Nullable TenantContact contact,
      ShopTemplate.@Nullable TemplateView template) {
    NewTenant from(ShopTemplate.@Nullable TemplateView chosen) {
      return new NewTenant(
          id, kind, name, taxCode, ownerEmail, storeName, trade, line, contact, chosen);
    }
  }

  /** Đại lý đứng ra mở quán. */
  record Partner(UUID id, String name) {}

  record Result(boolean created, InvitationService.Issued ownerInvitation) {}

  private final TenantRepository tenants;
  private final StoreRepository stores;
  private final MembershipRepository memberships;
  private final InvitationService invitations;
  private final ShopTemplates templates;
  private final AuditLog audit;
  private final TransactionTemplate transaction;

  /**
   * Gửi lại cùng ID không tạo quán thứ hai mà cấp mã mời mới, vì mã cũ có thể đã thất lạc cùng
   * response. Khi quán đã có chủ thì từ chối: không ai được tự mời thêm chủ vào quán của người
   * khác.
   */
  Result register(UUID actorId, @Nullable Partner partner, NewTenant tenant) {
    return TenantContext.<Result, RuntimeException>callAs(
        tenant.id(), () -> transaction.execute(s -> registerInTenant(actorId, partner, tenant)));
  }

  /** Lời mời cũ hết hạn hoặc sai email. Chỉ khi quán chưa có chủ. */
  InvitationService.Issued inviteOwner(
      UUID actorId, @Nullable Partner partner, UUID tenantId, String email) {
    return TenantContext.<InvitationService.Issued, RuntimeException>callAs(
        tenantId,
        () ->
            transaction.execute(s -> {
              var tenant =
                  tenants.findAndLockById(tenantId).orElseThrow(BusinessException::notFound);
              if (!openedBy(tenant, partner)) {
                throw BusinessException.notFound();
              }
              return issue(actorId, tenantId, email);
            }));
  }

  private Result registerInTenant(UUID actorId, @Nullable Partner partner, NewTenant tenant) {
    // Khóa dòng để hai lần gửi lại không cấp mã song song.
    var existing = tenants.findAndLockById(tenant.id());
    if (existing.isEmpty()) {
      create(actorId, partner, tenant);
    } else {
      var found = existing.get();
      if (found.kind() != tenant.kind()
          || !found.taxCode().equals(tenant.taxCode())
          || !openedBy(found, partner)) {
        throw BusinessException.conflict(
            "TENANT_ID_TAKEN", "Mã số thuế hoặc mã quán đã được dùng cho quán khác");
      }
    }
    return new Result(existing.isEmpty(), issue(actorId, tenant.id(), tenant.ownerEmail()));
  }

  private void create(UUID actorId, @Nullable Partner partner, NewTenant tenant) {
    var name = tenant.name().strip();
    try {
      var opened = new Tenant(tenant.id(), tenant.kind(), name, tenant.taxCode(), partner);
      opened.changeTrade(tenant.trade(), tenant.line());
      if (tenant.contact() != null) {
        opened.changeContact(tenant.contact().cleaned());
      }
      tenants.saveAndFlush(opened);
    } catch (DataIntegrityViolationException e) {
      if (e.getCause() instanceof ConstraintViolationException broken
          && TAX_CODE_CONSTRAINT.equals(broken.getConstraintName())) {
        throw BusinessException.conflict("TAX_CODE_TAKEN", "Mã số thuế này đã có trên Omnistock");
      }
      throw e;
    }
    var storeId = UUID.randomUUID();
    if (tenant.storeName() != null) {
      stores.saveAndFlush(new Store(storeId, tenant.storeName().strip()));
    }
    var detail = new HashMap<String, Object>();
    detail.put("kind", tenant.kind());
    detail.put("name", name);
    detail.put("taxCode", tenant.taxCode());
    detail.put("trade", tenant.trade());
    if (tenant.line() != null) {
      detail.put("line", tenant.line());
    }
    if (partner != null) {
      detail.put("partner", partner.id());
    }
    if (tenant.template() != null) {
      detail.put("template", tenant.template().id());
    }
    audit.record(actorId, "TENANT_REGISTERED", detail);
    if (tenant.template() != null) {
      templates.fill(actorId, tenant.id(), storeId, tenant.template());
    }
  }

  /** Người vận hành ({@code partner} trống) lo được mọi quán; đại lý chỉ lo quán mình mở. */
  private static boolean openedBy(Tenant tenant, @Nullable Partner partner) {
    return partner == null || partner.id().equals(tenant.partnerId());
  }

  private InvitationService.Issued issue(UUID actorId, UUID tenantId, String email) {
    if (!memberships.lockActiveOwners().isEmpty()) {
      throw BusinessException.conflict("TENANT_HAS_OWNER", "Quán đã có chủ");
    }
    return invitations.issueFirstOwner(tenantId, actorId, email);
  }
}
