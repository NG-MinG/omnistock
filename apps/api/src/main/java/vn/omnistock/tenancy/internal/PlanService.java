package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;

/** Gói cước (docs/specs/TEN-4). Người vận hành ghi; cửa hàng chỉ xem. */
@Service
@RequiredArgsConstructor
class PlanService {
  private static final int SHOWN = 50;

  record PlanTermView(
      UUID id,
      String planName,
      LocalDate endsOn,
      @Nullable Integer maxStores,
      @Nullable Integer maxStaff,
      long paidAmount,
      @Nullable String note,
      Instant createdAt,
      @Nullable Instant voidedAt,
      @Nullable String voidReason) {
    private static PlanTermView of(PlanTerm t) {
      return new PlanTermView(
          t.id(),
          t.planName(),
          t.endsOn(),
          t.maxStores(),
          t.maxStaff(),
          t.paidAmount(),
          t.note(),
          t.createdAt(),
          t.voidedAt(),
          t.voidReason());
    }
  }

  /** Một lần đóng tiền, phần cửa hàng được thấy: không có ghi chú nội bộ của Omnistock. */
  record PlanPayment(Instant at, String planName, LocalDate endsOn, long amount) {}

  /**
   * @param lastDay ngày cuối còn mở được việc mới, đã tính những ngày chờ
   * @param payments chỉ chủ cửa hàng thấy
   */
  record MyPlan(
      Plan.State state,
      @Nullable String name,
      @Nullable LocalDate endsOn,
      @Nullable LocalDate lastDay,
      long stores,
      @Nullable Integer maxStores,
      long staff,
      @Nullable Integer maxStaff,
      List<PlanPayment> payments) {}

  private final PlanTermRepository terms;
  private final TenantRepository tenants;
  private final CommissionRepository commissions;
  private final StoreRepository stores;
  private final MembershipRepository memberships;
  private final AuditLog audit;
  private final TransactionTemplate transaction;

  List<PlanTermView> list(UUID tenantId) {
    return inShop(
        tenantId,
        () -> {
          requireShop(tenants.findById(tenantId).orElseThrow(BusinessException::notFound));
          return terms.findByOrderByCreatedAtDescIdDesc(Limit.of(SHOWN)).stream()
              .map(PlanTermView::of)
              .toList();
        });
  }

  /** Gửi lại cùng mã không ghi dòng thứ hai. */
  void record(UUID operatorId, UUID tenantId, UUID id, PlanTerm.Details details) {
    int percent = commissionPercent(tenantId);
    inShop(
        tenantId,
        () -> {
          var tenant = tenants.findAndLockById(tenantId).orElseThrow(BusinessException::notFound);
          requireShop(tenant);
          var existing = terms.findById(id);
          if (existing.isPresent()) {
            if (!existing.get().details().equals(details)) {
              throw BusinessException.conflict("PLAN_TERM_TAKEN", "Lần đóng tiền này đã được ghi");
            }
            return false;
          }
          var term = terms.save(new PlanTerm(id, details, operatorId, Instant.now()));
          tenant.usePlan(term);
          var partnerId = tenant.partnerId();
          if (partnerId != null && Commission.on(term.paidAmount(), percent) > 0) {
            commissions.save(new Commission(term, partnerId, percent, Plan.today()));
          }
          var payload = new HashMap<String, @Nullable Object>();
          payload.put("term", id);
          payload.put("plan", details.planName());
          payload.put("endsOn", details.endsOn().toString());
          payload.put("maxStores", details.maxStores());
          payload.put("maxStaff", details.maxStaff());
          payload.put("paid", details.paidAmount());
          audit.record(operatorId, "PLAN_RECORDED", payload);
          return true;
        });
  }

  void voidTerm(UUID operatorId, UUID tenantId, UUID id, String reason) {
    inShop(
        tenantId,
        () -> {
          var tenant = tenants.findAndLockById(tenantId).orElseThrow(BusinessException::notFound);
          var term = terms.findById(id).orElseThrow(BusinessException::notFound);
          if (term.voided()) {
            return false;
          }
          var now = Instant.now();
          term.voidBy(operatorId, reason, now);
          commissions.findById(id).ifPresent(c -> c.voidAt(now));
          terms.flush();
          tenant.usePlan(terms.findFirstByVoidedAtIsNullOrderByCreatedAtDescIdDesc().orElse(null));
          audit.record(operatorId, "PLAN_VOIDED", Map.of("term", id, "reason", reason));
          return true;
        });
  }

  @Transactional(readOnly = true)
  public MyPlan mine(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    var tenant = tenants.findById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var endsOn = tenant.planEndsOn();
    return new MyPlan(
        Plan.stateOn(endsOn, Plan.today()),
        tenant.planName(),
        endsOn,
        endsOn == null ? null : endsOn.plusDays(Plan.GRACE_DAYS),
        stores.count(),
        tenant.maxStores(),
        memberships.countActive(),
        tenant.maxStaff(),
        user.role() == Role.OWNER ? payments() : List.of());
  }

  private List<PlanPayment> payments() {
    return terms.findByOrderByCreatedAtDescIdDesc(Limit.of(SHOWN)).stream()
        .filter(t -> !t.voided())
        .map(t -> new PlanPayment(t.createdAt(), t.planName(), t.endsOn(), t.paidAmount()))
        .toList();
  }

  /**
   * Mức nằm ở dòng của đại lý, cửa hàng không đọc được, nên hỏi trước khi vào phạm vi của cửa hàng.
   */
  private int commissionPercent(UUID shopId) {
    return TenantContext.<Optional<UUID>, RuntimeException>callAs(
            shopId, () -> tenants.findPartnerId(shopId))
        .flatMap(partnerId ->
            TenantContext.<Optional<Integer>, RuntimeException>callAs(
                partnerId, () -> tenants.findCommissionPercent(partnerId)))
        .orElse(0);
  }

  private static void requireShop(Tenant tenant) {
    if (tenant.kind() != Tenant.Kind.SHOP) {
      throw BusinessException.conflict("NOT_A_SHOP", "Đại lý không dùng gói cước");
    }
    if (tenant.trainingOf() != null) {
      throw BusinessException.notFound();
    }
  }

  private <T> T inShop(UUID tenantId, Supplier<T> work) {
    return TenantContext.<T, RuntimeException>callAs(
        tenantId, () -> transaction.execute(s -> work.get()));
  }
}
