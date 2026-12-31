package vn.omnistock.dining.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.tenancy.ApprovalStatus;

interface GuestRoundRepository extends JpaRepository<GuestRound, UUID> {
  record Place(UUID tableId, @Nullable UUID sessionId) {}

  /** Chỉ lấy ID: phải khóa phiên và bàn trước rồi mới được đọc lượt. */
  @Query(
      """
      select new vn.omnistock.dining.internal.GuestRoundRepository$Place(r.tableId, r.sessionId)
      from GuestRound r where r.id = :id and r.storeId = :storeId\
      """)
  Optional<Place> findPlace(UUID id, UUID storeId);

  Optional<GuestRound> findFirstByGuestHashAndTableIdOrderByCreatedAtDesc(
      String guestHash, UUID tableId);

  /** Lượt còn chờ được: chưa quá giờ và bàn chưa đóng từ lúc gửi. */
  @Query(
      """
      select r from GuestRound r
      where r.tableId = :tableId and r.status = PENDING and r.createdAt > :since
        and (r.sessionId is null or exists (
          select 1 from TableSession s where s.id = r.sessionId and s.closedAt is null))\
      """)
  List<GuestRound> waitingAt(UUID tableId, Instant since);

  @Query(
      """
      select r from GuestRound r
      where r.storeId = :storeId and r.status = PENDING and r.createdAt > :since
        and (r.sessionId is null or exists (
          select 1 from TableSession s where s.id = r.sessionId and s.closedAt is null))
      order by r.createdAt, r.id\
      """)
  List<GuestRound> waitingIn(UUID storeId, Instant since);

  /** Bàn vừa mở: lượt khách gửi lúc bàn còn trống thuộc về phiên này, và hết theo phiên này. */
  @Modifying(flushAutomatically = true)
  @Query(
      """
      update GuestRound r set r.sessionId = :sessionId
      where r.tableId = :tableId and r.status = PENDING and r.sessionId is null\
      """)
  void attach(UUID tableId, UUID sessionId);

  long countByGuestHashAndStatusAndDecidedByIsNullAndCreatedAtAfter(
      String guestHash, ApprovalStatus status, Instant since);
}

interface BillReportRepository extends JpaRepository<BillReport, UUID> {
  Optional<BillReport> findByOrderId(UUID orderId);

  boolean existsByOrderId(UUID orderId);
}

interface TableCallRepository extends JpaRepository<TableCall, UUID> {
  List<TableCall> findAllBySessionIdAndDoneAtIsNullOrderByKind(UUID sessionId);

  List<TableCall> findAllByStoreIdAndDoneAtIsNullOrderByCreatedAtAscIdAsc(UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from TableCall c where c.id = :id and c.storeId = :storeId")
  Optional<TableCall> lock(UUID id, UUID storeId);
}
