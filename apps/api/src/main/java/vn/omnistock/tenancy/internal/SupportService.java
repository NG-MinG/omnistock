package vn.omnistock.tenancy.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;

/** Chủ cửa hàng mở, tắt và xem lại quyền vào xem của đại lý (docs/specs/PAR-2). */
@Service
@RequiredArgsConstructor
class SupportService {
  private static final int SHOWN = 10;

  record SupportVisit(String email, SupportAccess.Section section, Instant firstAt) {}

  record SupportGrantView(
      UUID id,
      boolean open,
      Instant grantedAt,
      String grantedBy,
      Instant expiresAt,
      @Nullable Instant endedAt,
      List<SupportVisit> visits) {}

  /** {@code partnerName} trống: cửa hàng mở trực tiếp, không có đại lý nào để cho xem. */
  record SupportAccessView(@Nullable String partnerName, List<SupportGrantView> grants) {}

  private final TenantRepository tenants;
  private final SupportGrantRepository grants;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public SupportAccessView view(CurrentUser user) {
    user.require(Role.OWNER);
    var tenant = tenants.findById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var recent = grants.findByOrderByGrantedAtDescIdDesc(Limit.of(SHOWN));
    var names = staff.displayNames(recent.stream().map(SupportGrant::grantedBy).toList());
    var visits =
        recent.isEmpty()
            ? Map.<UUID, List<SupportVisit>>of()
            : grants.findViews(recent.stream().map(SupportGrant::id).toList()).stream()
                .collect(
                    Collectors.groupingBy(
                        SupportGrantRepository.ViewRow::getGrantId,
                        Collectors.mapping(
                            v ->
                                new SupportVisit(
                                    v.getEmail(),
                                    SupportAccess.Section.valueOf(v.getSection()),
                                    v.getFirstAt()),
                            Collectors.toList())));
    var now = Instant.now();
    return new SupportAccessView(
        tenant.partnerName(),
        recent.stream()
            .map(g ->
                new SupportGrantView(
                    g.id(),
                    g.openAt(now),
                    g.grantedAt(),
                    names.getOrDefault(g.grantedBy(), ""),
                    g.expiresAt(),
                    g.endedAt(),
                    visits.getOrDefault(g.id(), List.of())))
            .toList());
  }

  /** Gửi lại cùng mã không mở lần thứ hai và không kéo dài hạn. */
  @Transactional
  public void open(CurrentUser user, UUID id, int hours) {
    user.require(Role.OWNER);
    // Khóa dòng cửa hàng để hai chủ cửa hàng không cùng mở.
    var tenant = tenants.findAndLockById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var partnerId = tenant.partnerId();
    if (partnerId == null) {
      throw BusinessException.conflict("NO_PARTNER", "Cửa hàng này không có đại lý");
    }
    if (grants.existsById(id)) {
      return;
    }
    var now = Instant.now();
    if (grants.findOpen(now).isPresent()) {
      throw BusinessException.conflict("SUPPORT_OPEN", "Đại lý đang xem được rồi");
    }
    var grant = new SupportGrant(id, partnerId, user.userId(), now, Duration.ofHours(hours));
    grants.save(grant);
    audit.record(
        user.userId(),
        "SUPPORT_OPENED",
        Map.of("grant", id, "partner", partnerId, "until", grant.expiresAt().toString()));
  }

  @Transactional
  public void end(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    tenants.findAndLockById(user.tenantId());
    var now = Instant.now();
    var grant = grants.findById(id).orElseThrow(BusinessException::notFound);
    if (grant.openAt(now)) {
      grant.end(user.userId(), now);
      audit.record(user.userId(), "SUPPORT_ENDED", Map.of("grant", id));
    }
  }
}
