package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface SupportGrantRepository extends JpaRepository<SupportGrant, UUID> {
  List<SupportGrant> findByOrderByGrantedAtDescIdDesc(Limit limit);

  @Query("select g from SupportGrant g where g.endedAt is null and g.expiresAt > :now")
  Optional<SupportGrant> findOpen(Instant now);

  /** Chạy trong phạm vi của quán, ở đầu mỗi yêu cầu của đại lý. */
  @Transactional(readOnly = true)
  @Query(
      """
      select g.id from SupportGrant g join Tenant t on t.id = g.tenantId
      where g.partnerId in :partners and g.partnerId = t.partnerId and t.status = ACTIVE
        and g.endedAt is null and g.expiresAt > :now\
      """)
  Optional<UUID> findOpenFor(Collection<UUID> partners, Instant now);

  /** SQL vì {@code @TenantId} chỉ thấy một tenant. Chạy trong phạm vi của đại lý. */
  @Transactional(readOnly = true)
  @Query(
      value =
          """
          select t.id as "id", t.name as "name", t.logo_id as "logoId", t.trade as "trade",
            t.business_line as "line",
            t.partner_name as "partnerName", max(g.expires_at) as "supportUntil"
          from support_grant g join tenant t on t.id = g.tenant_id
          where g.partner_id = current_tenant_id() and t.partner_id = current_tenant_id()
            and t.status = 'ACTIVE' and g.ended_at is null and g.expires_at > now()
          group by t.id order by t.name, t.id
          """,
      nativeQuery = true)
  List<SupportedShop> findShopsOpenToMe();

  interface SupportedShop {
    UUID getId();

    String getName();

    @Nullable UUID getLogoId();

    String getTrade();

    @Nullable String getLine();

    String getPartnerName();

    Instant getSupportUntil();
  }

  /** Trả 1 khi đây là lần đầu người này xem phần này. */
  @Modifying
  @Query(
      value =
          """
          insert into support_view (tenant_id, grant_id, user_id, section, viewer_email)
          values (current_tenant_id(), :grantId, :userId, :section, :email)
          on conflict do nothing
          """,
      nativeQuery = true)
  int addView(UUID grantId, UUID userId, String section, String email);

  @Query(
      value =
          """
          select grant_id as "grantId", viewer_email as "email", section as "section",
            first_at as "firstAt"
          from support_view where grant_id in (:grantIds) order by first_at, section
          """,
      nativeQuery = true)
  List<ViewRow> findViews(Collection<UUID> grantIds);

  interface ViewRow {
    UUID getGrantId();

    String getEmail();

    String getSection();

    Instant getFirstAt();
  }
}
