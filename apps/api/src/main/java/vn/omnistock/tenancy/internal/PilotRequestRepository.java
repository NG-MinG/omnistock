package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface PilotRequestRepository extends JpaRepository<PilotRequest, UUID> {
  /** SQL vì gửi lại phải là một dòng, mà người gửi không có quyền đọc xem dòng đó có chưa. */
  @Modifying
  @Query(
      value =
          """
          insert into pilot_request (id, name, phone, trade, shop_size, note, consent_version)
          values (:id, :name, :phone, :trade, :shopSize, :note, :consentVersion)
          on conflict do nothing
          """,
      nativeQuery = true)
  void add(
      UUID id,
      String name,
      String phone,
      String trade,
      @Nullable String shopSize,
      @Nullable String note,
      String consentVersion);

  /** Gọi trong {@code TenantContext.callAsOperator}; ngoài phạm vi đó RLS trả 0 dòng. */
  @Transactional(readOnly = true)
  @Query(
      """
      select r from PilotRequest r
      order by case when r.outcome is null then 0 else 1 end, r.createdAt desc, r.id\
      """)
  List<PilotRequest> findWaitingFirst(Limit limit);

  @Query(value = "select purge_pilot_requests()", nativeQuery = true)
  long purgeExpired();
}
