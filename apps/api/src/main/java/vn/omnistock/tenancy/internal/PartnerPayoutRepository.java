package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PartnerPayoutRepository extends JpaRepository<PartnerPayout, UUID> {
  List<PartnerPayout> findByOrderByCreatedAtDescIdDesc(Limit limit);

  @Query("select coalesce(sum(p.amount), 0) from PartnerPayout p")
  long sumPaid();

  /** Gom mọi khoản trả được và mọi khoản phải trừ lại vào lần trả này, trong một câu lệnh. */
  @Modifying
  @Query(
      value =
          """
          insert into partner_payout_line (tenant_id, shop_id, term_id, kind, payout_id, amount)
          select partner_id, shop_id, term_id,
            case state when 'READY' then 'EARNED' else 'CLAWBACK' end, :payoutId,
            case state when 'READY' then amount else -amount end
          from partner_commission where state in ('READY', 'TO_CLAW_BACK')
          """,
      nativeQuery = true)
  int collect(UUID payoutId);

  @Query(
      value =
          """
          select cast(coalesce(sum(amount), 0) as bigint) from partner_payout_line
          where tenant_id = current_tenant_id() and payout_id = :payoutId
          """,
      nativeQuery = true)
  long sumLines(UUID payoutId);
}
