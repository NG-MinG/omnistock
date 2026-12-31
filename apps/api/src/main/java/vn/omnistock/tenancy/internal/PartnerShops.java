package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Đại lý mở quán và xem tiến độ (docs/specs/PAR-1). Không có đường nào tới dữ liệu bán hàng. */
@Service
@RequiredArgsConstructor
class PartnerShops {
  static final int SHOWN = 200;
  static final int MAX_WAITING = 20;

  record PartnerShop(
      UUID id,
      String name,
      boolean suspended,
      Instant openedAt,
      @Nullable Instant ownerJoinedAt,
      @Nullable Instant menuAddedAt,
      @Nullable Instant shiftOpenedAt,
      @Nullable Instant firstSoldAt,
      @Nullable LocalDate lastSoldOn,
      @Nullable Instant supportUntil,
      TenantContact contact,
      Tenant.Trade trade,
      @Nullable Instant tablesAddedAt,
      @Nullable Instant staffJoinedAt,
      @Nullable LocalDate followUpOn) {}

  private final TenantRepository tenants;
  private final TenantRegistration registration;
  private final ShopTemplates templates;
  private final TransactionTemplate transaction;

  List<PartnerShop> list(CurrentUser user, String text) {
    user.require(Role.OWNER);
    return tenants.findPartnerShops(text.strip(), SHOWN).stream()
        .map(r ->
            new PartnerShop(
                r.getId(),
                r.getName(),
                r.getSuspended(),
                r.getOpenedAt(),
                r.getOwnerJoinedAt(),
                r.getMenuAddedAt(),
                r.getShiftOpenedAt(),
                r.getFirstSoldAt(),
                r.getLastSoldOn(),
                r.getSupportUntil(),
                new TenantContact(r.getContactName(), r.getContactPhone(), r.getContactAddress()),
                Tenant.Trade.valueOf(r.getTrade()),
                r.getTablesAddedAt(),
                r.getStaffJoinedAt(),
                r.getFollowUpOn()))
        .toList();
  }

  // Không @Transactional: việc mở quán phải đổi phạm vi sang quán mới, và phạm vi chỉ đổi được khi
  // chưa có transaction nào.
  TenantRegistration.Result open(
      CurrentUser user, TenantRegistration.NewTenant shop, @Nullable UUID templateId) {
    var partner = partnerOf(user);
    boolean opened = tenants.existsByIdAndPartnerId(shop.id(), partner.id());
    if (!opened && tenants.countPartnerShopsWithoutOwner() >= MAX_WAITING) {
      throw BusinessException.conflict(
          "TOO_MANY_WAITING",
          "Đang có " + MAX_WAITING + " quán chưa có chủ nhận. Nhờ chủ quán nhận trước");
    }
    // Gửi lại sau khi đã mở: mẫu có thể vừa bị ngừng, và dù sao cũng không ghi lần hai.
    var template = opened || templateId == null ? null : templates.usable(user, templateId);
    return registration.register(user.userId(), partner, shop.from(template));
  }

  InvitationService.Issued inviteOwner(CurrentUser user, UUID shopId, String email) {
    return registration.inviteOwner(user.userId(), partnerOf(user), shopId, email);
  }

  private TenantRegistration.Partner partnerOf(CurrentUser user) {
    user.require(Role.OWNER);
    var name =
        transaction.execute(
            s -> tenants.findById(user.tenantId()).orElseThrow(BusinessException::notFound).name());
    return new TenantRegistration.Partner(user.tenantId(), name);
  }
}
