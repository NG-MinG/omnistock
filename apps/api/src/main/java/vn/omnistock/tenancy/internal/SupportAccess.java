package vn.omnistock.tenancy.internal;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;

/**
 * Người của đại lý vào xem quán (docs/specs/PAR-2). Vai trò quản lý ở đây chỉ để đọc được phần
 * thiết lập; thứ thật sự chặn là danh sách đường dẫn trong {@link #SECTIONS}.
 */
@Component
@RequiredArgsConstructor
class SupportAccess {
  enum Section {
    MENU,
    STORES
  }

  record Visit(CurrentUser user, UUID grantId) {}

  /** Không có mã QR của bàn (có mã là gọi món được), đơn, tiền, kho, khách hay nhân viên. */
  private static final Map<Section, RequestMatcher> SECTIONS =
      Map.of(
          Section.MENU,
          reading("menu", "menu/items/*/prices", "menu/channel-prices", "stores/*/menu"),
          Section.STORES,
          reading(
              "stores",
              "stores/*",
              "stores/*/tables",
              "stores/*/service-charge",
              "stores/*/cash-rounding",
              "stores/*/discount-policy"));

  private final MembershipRepository memberships;
  private final SupportGrantRepository grants;
  private final StoreRepository stores;
  private final AuditLog audit;
  private final TransactionTemplate transaction;

  static Optional<Section> sectionOf(HttpServletRequest request) {
    return SECTIONS.entrySet().stream()
        .filter(e -> e.getValue().matches(request))
        .map(Map.Entry::getKey)
        .findFirst();
  }

  /** Gọi khi chưa ở trong phạm vi nào. Phần lớn người lạ dừng ở câu hỏi đầu tiên. */
  Optional<Visit> find(UUID tenantId, Identity identity) {
    var partners =
        TenantContext.<List<UUID>, RuntimeException>callAsUser(
            identity.userId(), memberships::findMyPartners);
    if (partners.isEmpty()) {
      return Optional.empty();
    }
    return TenantContext.<Optional<Visit>, RuntimeException>callAs(
        tenantId,
        () ->
            grants
                .findOpenFor(partners, Instant.now())
                .map(grantId ->
                    new Visit(
                        new CurrentUser(
                            identity.userId(),
                            tenantId,
                            Role.MANAGER,
                            Set.copyOf(stores.findAllIds())),
                        grantId)));
  }

  /** Chỉ lần đầu mới vào nhật ký: đủ biết ai xem gì, mà không ghi ở mỗi yêu cầu. */
  void recordView(Visit visit, Identity identity, Section section) {
    transaction.executeWithoutResult(s -> {
      var email = Objects.requireNonNullElse(identity.verifiedEmail(), "không rõ email");
      if (grants.addView(visit.grantId(), identity.userId(), section.name(), email) > 0) {
        audit.record(
            identity.userId(),
            "SUPPORT_VIEWED",
            Map.of("grant", visit.grantId(), "section", section));
      }
    });
  }

  /** Các quán đang cho những đại lý trong {@code mine} vào xem. */
  List<MyTenant> shopsOpenTo(List<MyTenant> mine) {
    return mine.stream()
        .filter(t -> t.kind() == Tenant.Kind.PARTNER && !t.suspended())
        .flatMap(partner ->
            TenantContext.<List<SupportGrantRepository.SupportedShop>, RuntimeException>callAs(
                partner.id(), grants::findShopsOpenToMe)
                .stream())
        // Vừa làm ở quán vừa thuộc đại lý: giữ quyền nhân viên (AC11).
        .filter(shop -> mine.stream().noneMatch(t -> t.id().equals(shop.getId())))
        .map(shop ->
            new MyTenant(
                shop.getId(),
                Tenant.Kind.SHOP,
                shop.getName(),
                shop.getLogoId(),
                Tenant.Trade.valueOf(shop.getTrade()),
                BusinessLine.of(shop.getLine()),
                TenantContext.DAY_CLOSES_AT_STANDARD,
                Role.MANAGER,
                null,
                Set.of(Role.MANAGER),
                Set.of(),
                false,
                shop.getPartnerName(),
                Plan.State.NONE,
                null,
                null,
                shop.getSupportUntil()))
        .toList();
  }

  private static RequestMatcher reading(String... paths) {
    var builder = PathPatternRequestMatcher.withDefaults();
    return new OrRequestMatcher(
        Stream.of(paths)
            .<RequestMatcher>map(p -> builder.matcher(HttpMethod.GET, "/api/v1/" + p))
            .toList());
  }
}
