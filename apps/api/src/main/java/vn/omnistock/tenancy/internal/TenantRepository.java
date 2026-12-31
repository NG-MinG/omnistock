package vn.omnistock.tenancy.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface TenantRepository extends JpaRepository<Tenant, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Tenant> findAndLockById(UUID id);

  /** Khách còn vào được: không bị khóa, và nếu là quán tập huấn thì chưa hết hạn. */
  @Transactional(readOnly = true)
  @Query(
      """
      select count(t) > 0 from Tenant t where t.id = :id and t.status = ACTIVE
        and (t.trainingEndsAt is null or t.trainingEndsAt > instant)\
      """)
  boolean isOpenToGuests(UUID id);

  @Transactional(readOnly = true)
  @Query("select t.trainingOf from Tenant t where t.id = :id")
  Optional<UUID> findTrainingOf(UUID id);

  /** Chạy trong phạm vi của quán thật: RLS cho thấy các quán tập huấn chính nó tạo. */
  @Transactional(readOnly = true)
  @Query("select t from Tenant t where t.trainingOf = :shopId order by t.createdAt desc, t.id")
  List<Tenant> findTrainingShops(UUID shopId);

  @Query("select count(t) from Tenant t where t.trainingOf = :shopId and t.createdAt > :since")
  long countTrainingShopsSince(UUID shopId, Instant since);

  /** Xem V46. Tên bảng chỉ lấy từ {@code TrainingSetup}, không bao giờ từ yêu cầu. */
  @Query(value = "select setup_rows(cast(:table as regclass))", nativeQuery = true)
  String setupRows(String table);

  @Query(
      value = "select add_setup_rows(cast(:table as regclass), :rows, :leftEmpty)",
      nativeQuery = true)
  long addSetupRows(String table, String rows, String leftEmpty);

  @Transactional(readOnly = true)
  @Query("select t.dayClosesAt from Tenant t where t.id = :id")
  Optional<Integer> findDayClosesAt(UUID id);

  @Transactional(readOnly = true)
  @Query("select t.planEndsOn from Tenant t where t.id = :id")
  Optional<LocalDate> findPlanEndsOn(UUID id);

  @Transactional(readOnly = true)
  @Query("select t.partnerId from Tenant t where t.id = :id")
  Optional<UUID> findPartnerId(UUID id);

  @Transactional(readOnly = true)
  @Query("select t.commissionPercent from Tenant t where t.id = :id")
  Optional<Integer> findCommissionPercent(UUID id);

  /** Gọi trong {@code TenantContext.callAsOperator}; ngoài phạm vi đó RLS trả 0 dòng. */
  @Transactional(readOnly = true)
  @Query(
      """
      select t from Tenant t
      where t.trainingOf is null
        and (locate(lower(:text), lower(t.name)) > 0 or locate(:text, t.taxCode) > 0)
      order by t.createdAt desc, t.id\
      """)
  List<Tenant> search(String text, Limit limit);

  /** Chạy trong phạm vi của đại lý: RLS chỉ cho thấy quán do chính đại lý đó mở. */
  @Transactional(readOnly = true)
  boolean existsByIdAndPartnerId(UUID id, UUID partnerId);

  @Transactional(readOnly = true)
  @Query(
      value =
          """
          select count(*) from tenant t
          where t.partner_id = current_tenant_id() and not exists (
            select from tenant_milestone m where m.tenant_id = t.id and m.step = 'OWNER_JOINED')
          """,
      nativeQuery = true)
  long countPartnerShopsWithoutOwner();

  /** SQL vì {@code @TenantId} chỉ thấy một tenant, còn ở đây gộp mốc của nhiều quán. */
  @Transactional(readOnly = true)
  @Query(
      value =
          """
          select t.id as "id", t.name as "name", t.status = 'SUSPENDED' as "suspended",
            t.created_at as "openedAt", t.trade as "trade", t.contact_name as "contactName",
            t.contact_phone as "contactPhone", t.contact_address as "contactAddress",
            max(m.first_at) filter (where m.step = 'OWNER_JOINED') as "ownerJoinedAt",
            max(m.first_at) filter (where m.step = 'MENU_ADDED') as "menuAddedAt",
            max(m.first_at) filter (where m.step = 'TABLES_ADDED') as "tablesAddedAt",
            max(m.first_at) filter (where m.step = 'STAFF_JOINED') as "staffJoinedAt",
            max(m.first_at) filter (where m.step = 'SHIFT_OPENED') as "shiftOpenedAt",
            max(m.first_at) filter (where m.step = 'SOLD') as "firstSoldAt",
            max(m.last_on) filter (where m.step = 'SOLD') as "lastSoldOn",
            (select max(g.expires_at) from support_grant g
              where g.tenant_id = t.id and g.ended_at is null and g.expires_at > now()
            ) as "supportUntil",
            (select n.follow_up_on from partner_note n where n.shop_id = t.id
              order by n.written_at desc, n.id limit 1) as "followUpOn"
          from tenant t left join tenant_milestone m on m.tenant_id = t.id
          where t.partner_id = current_tenant_id()
            and (strpos(lower(t.name), lower(:text)) > 0 or strpos(t.tax_code, :text) > 0)
          group by t.id order by t.created_at desc, t.id limit :shown
          """,
      nativeQuery = true)
  List<PartnerShopRow> findPartnerShops(String text, int shown);

  interface PartnerShopRow {
    UUID getId();

    String getName();

    boolean getSuspended();

    Instant getOpenedAt();

    @Nullable Instant getOwnerJoinedAt();

    @Nullable Instant getMenuAddedAt();

    @Nullable Instant getShiftOpenedAt();

    @Nullable Instant getFirstSoldAt();

    @Nullable LocalDate getLastSoldOn();

    @Nullable Instant getSupportUntil();

    String getTrade();

    @Nullable Instant getTablesAddedAt();

    @Nullable Instant getStaffJoinedAt();

    @Nullable LocalDate getFollowUpOn();

    @Nullable String getContactName();

    @Nullable String getContactPhone();

    @Nullable String getContactAddress();
  }

  @Query(
      value =
          """
          select exists (select from tenant_milestone
            where tenant_id = current_tenant_id() and step = :step and last_on >= :today)
          """,
      nativeQuery = true)
  boolean reachedOn(String step, LocalDate today);

  @Query(
      value = "select step from tenant_milestone where tenant_id = current_tenant_id()",
      nativeQuery = true)
  List<String> stepsReached();

  @Modifying
  @Query(
      value =
          """
          insert into tenant_milestone (tenant_id, step, last_on)
          values (current_tenant_id(), :step, :today)
          on conflict (tenant_id, step) do update set last_on = excluded.last_on
          where tenant_milestone.last_on < excluded.last_on
          """,
      nativeQuery = true)
  void recordMilestone(String step, LocalDate today);
}
