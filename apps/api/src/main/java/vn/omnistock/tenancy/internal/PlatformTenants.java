package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.TenantContext;

/**
 * Người vận hành tìm, tạm khóa và mở lại cửa hàng (docs/specs/TEN-5). Không đọc dữ liệu bán hàng.
 */
@Service
@RequiredArgsConstructor
class PlatformTenants {
  static final int SHOWN = 50;

  record PlatformTenant(
      UUID id,
      Tenant.Kind kind,
      String name,
      String taxCode,
      boolean suspended,
      @Nullable String suspendedReason,
      @Nullable Instant suspendedAt,
      @Nullable Instant createdAt,
      @Nullable String partnerName,
      @Nullable String planName,
      @Nullable LocalDate planEndsOn,
      Plan.State planState,
      TenantContact contact) {
    private static PlatformTenant of(Tenant t) {
      return new PlatformTenant(
          t.id(),
          t.kind(),
          t.name(),
          t.taxCode(),
          t.suspended(),
          t.suspendedReason(),
          t.suspendedAt(),
          t.createdAt(),
          t.partnerName(),
          t.planName(),
          t.planEndsOn(),
          Plan.stateOn(t.planEndsOn(), Plan.today()),
          t.contact());
    }
  }

  private final TenantRepository tenants;
  private final AuditLog audit;
  private final TransactionTemplate transaction;

  List<PlatformTenant> find(UUID operatorId, String text) {
    return TenantContext.<List<Tenant>, RuntimeException>callAsOperator(
            operatorId, () -> tenants.search(text.strip(), Limit.of(SHOWN)))
        .stream()
        .map(PlatformTenant::of)
        .toList();
  }

  void setSuspended(UUID operatorId, UUID tenantId, boolean suspended, String reason) {
    TenantContext.<Void, RuntimeException>callAs(
        tenantId,
        () -> {
          transaction.executeWithoutResult(
              s -> change(operatorId, tenantId, suspended, reason.strip()));
          return null;
        });
  }

  private void change(UUID operatorId, UUID tenantId, boolean suspended, String reason) {
    var tenant =
        tenants
            .findAndLockById(tenantId)
            .filter(t -> t.trainingOf() == null) // chủ cửa hàng tự đóng, và tự hết hạn
            .orElseThrow(BusinessException::notFound);
    if (tenant.suspended() == suspended) {
      return;
    }
    if (suspended) {
      tenant.suspend(reason, Instant.now());
    } else {
      tenant.reopen();
    }
    audit.record(
        operatorId, suspended ? "TENANT_SUSPENDED" : "TENANT_REOPENED", Map.of("reason", reason));
  }
}
