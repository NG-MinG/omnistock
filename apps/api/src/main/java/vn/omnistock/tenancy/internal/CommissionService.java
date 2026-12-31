package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;

/** Hoa hồng đại lý (docs/specs/PAR-3). Khoản hoa hồng sinh ra ở {@link PlanService}. */
@Service
@RequiredArgsConstructor
class CommissionService {
  static final int SHOWN = 200;
  private static final int PAYOUTS_SHOWN = 50;

  enum State {
    HELD,
    NOT_SELLING,
    SHOP_SUSPENDED,
    READY,
    PAID,
    VOIDED,
    TO_CLAW_BACK,
    CLAWED_BACK
  }

  record CommissionLine(
      UUID id,
      String shopName,
      int percent,
      long paidAmount,
      long amount,
      State state,
      LocalDate earnedOn,
      LocalDate releasesOn) {}

  record PartnerPayoutView(UUID id, long amount, String reference, Instant createdAt) {}

  /**
   * @param waiting chưa trả được: còn giữ, cửa hàng chưa bán, cửa hàng bị khóa
   * @param clawBack đã trả nhưng cửa hàng được hoàn tiền, trừ vào lần trả tới
   * @param payable số phải chuyển lúc này
   * @param paid tổng đã chuyển
   */
  record PartnerCommissions(
      int percent,
      long waiting,
      long clawBack,
      long payable,
      long paid,
      List<CommissionLine> lines,
      List<PartnerPayoutView> payouts) {}

  private final TenantRepository tenants;
  private final CommissionRepository commissions;
  private final PartnerPayoutRepository payouts;
  private final AuditLog audit;
  private final TransactionTemplate transaction;

  @Transactional(readOnly = true)
  public PartnerCommissions mine(CurrentUser user) {
    user.require(Role.OWNER);
    return overview(tenants.findById(user.tenantId()).orElseThrow(BusinessException::notFound));
  }

  PartnerCommissions of(UUID partnerId) {
    return inPartner(partnerId, () -> overview(partner(tenants.findById(partnerId))));
  }

  void changeRate(UUID operatorId, UUID partnerId, int percent) {
    inPartner(
        partnerId,
        () -> {
          // Khóa dòng để hai người vận hành không cùng ghi một lần trả.
          var partner = partner(tenants.findAndLockById(partnerId));
          var before = partner.commissionPercent();
          if (before != percent) {
            partner.payCommission(percent);
            audit.record(
                operatorId, "COMMISSION_RATE_CHANGED", Map.of("from", before, "to", percent));
          }
          return true;
        });
  }

  /** Ghi lần đã chuyển tiền. {@code amount} là số người vận hành thấy và đã chuyển. */
  void recordPayout(UUID operatorId, UUID partnerId, UUID id, long amount, String reference) {
    inPartner(
        partnerId,
        () -> {
          var partner = partner(tenants.findAndLockById(partnerId));
          var existing = payouts.findById(id);
          if (existing.isPresent()) {
            var same = existing.get();
            if (same.amount() != amount || !same.reference().equals(reference)) {
              throw BusinessException.conflict("PAYOUT_TAKEN", "Lần trả này đã được ghi");
            }
            return false;
          }
          if (partner.suspended()) {
            throw BusinessException.conflict("PARTNER_SUSPENDED", "Đại lý đang bị tạm khóa");
          }
          payouts.saveAndFlush(new PartnerPayout(id, amount, reference, operatorId, Instant.now()));
          payouts.collect(id);
          if (payouts.sumLines(id) != amount) {
            throw BusinessException.conflict(
                "PAYOUT_CHANGED", "Số phải trả vừa thay đổi. Xem lại rồi ghi đúng số mới");
          }
          audit.record(
              operatorId,
              "PARTNER_PAID",
              Map.of("payout", id, "amount", amount, "reference", reference));
          return true;
        });
  }

  private PartnerCommissions overview(Tenant partner) {
    var sums =
        commissions.sumByState().stream()
            .collect(
                Collectors.toMap(
                    t -> State.valueOf(t.getState()), CommissionRepository.Total::getAmount));
    long waiting =
        sums.getOrDefault(State.HELD, 0L)
            + sums.getOrDefault(State.NOT_SELLING, 0L)
            + sums.getOrDefault(State.SHOP_SUSPENDED, 0L);
    long clawBack = sums.getOrDefault(State.TO_CLAW_BACK, 0L);
    return new PartnerCommissions(
        partner.commissionPercent(),
        waiting,
        clawBack,
        Math.max(0, sums.getOrDefault(State.READY, 0L) - clawBack),
        payouts.sumPaid(),
        commissions.findLatest(SHOWN).stream()
            .map(r ->
                new CommissionLine(
                    r.getId(),
                    r.getShopName(),
                    r.getPercent(),
                    r.getPaidAmount(),
                    r.getAmount(),
                    State.valueOf(r.getState()),
                    r.getEarnedOn(),
                    r.getReleasesOn()))
            .toList(),
        payouts.findByOrderByCreatedAtDescIdDesc(Limit.of(PAYOUTS_SHOWN)).stream()
            .map(p -> new PartnerPayoutView(p.id(), p.amount(), p.reference(), p.createdAt()))
            .toList());
  }

  private static Tenant partner(Optional<Tenant> found) {
    return found
        .filter(t -> t.kind() == Tenant.Kind.PARTNER)
        .orElseThrow(BusinessException::notFound);
  }

  private <T> T inPartner(UUID partnerId, Supplier<T> work) {
    return TenantContext.<T, RuntimeException>callAs(
        partnerId, () -> transaction.execute(s -> work.get()));
  }
}
