package vn.omnistock.dining.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface DiningTableRepository extends JpaRepository<DiningTable, UUID> {
  List<DiningTable> findAllByStoreIdOrderByPositionAscNameAscIdAsc(UUID storeId);

  boolean existsByStoreIdAndActiveTrueAndNameIgnoreCaseAndIdNot(UUID storeId, String name, UUID id);

  Optional<TableRef> findByQrSecretAndActiveTrue(String qrSecret);

  /** Mở phiên, chuyển tới và ngừng dùng một bàn đều khóa bàn đó trước. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select t from DiningTable t where t.id = :id and t.storeId = :storeId")
  Optional<DiningTable> lock(UUID id, UUID storeId);
}

interface TableClockRepository extends JpaRepository<TableClock, UUID> {
  Optional<TableClock> findByIdAndStoreId(UUID id, UUID storeId);

  Optional<TableClock> findBySessionIdAndStoppedAtIsNull(UUID sessionId);

  Optional<TableClock> findFirstBySessionIdOrderByStartedAtDesc(UUID sessionId);

  List<TableClock> findAllBySessionIdInAndStoppedAtIsNull(Collection<UUID> sessionIds);

  @Query(
      """
      select c from TableClock c where c.sessionId in (
        select s.id from TableSession s where s.id = :rootId or s.mergedInto = :rootId)
      order by c.startedAt, c.id\
      """)
  List<TableClock> findGroup(UUID rootId);

  @Query(
      """
      select c from TableClock c where c.sessionId in (
        select s.id from TableSession s where s.storeId = :storeId and s.closedAt is null)
      order by c.startedAt, c.id\
      """)
  List<TableClock> findAllOpenAt(UUID storeId);

  /** Một lượt đã dừng giờ và đã đóng bàn. */
  record Ended(TableClock clock, Instant closedAt) {}

  /** Chỉ đoạn cuối của mỗi lượt khách, không kể đoạn bị chốt vì khách sang bàn khác. */
  @Query(
      """
      select new vn.omnistock.dining.internal.TableClockRepository$Ended(c, s.closedAt)
      from TableClock c join TableSession s on s.id = c.sessionId
      where c.storeId = :storeId and c.stoppedBy = :userId and c.stoppedAt > :since
        and c.exact = false and s.closedAt is not null and not exists (
          select 1 from TableClock n where n.sessionId = c.sessionId and n.startedAt > c.startedAt)\
      """)
  List<Ended> findEndedBy(UUID storeId, UUID userId, Instant since);
}

interface TableSessionRepository extends JpaRepository<TableSession, UUID> {
  List<TableSession> findAllByStoreIdAndClosedAtIsNull(UUID storeId);

  Optional<TableSession> findByTableIdAndClosedAtIsNull(UUID tableId);

  /** Chỉ lấy ID khi còn phải khóa phiên rồi mới đọc. */
  @Query("select s.id from TableSession s where s.tableId = :tableId and s.closedAt is null")
  Optional<UUID> findOpenIdAt(UUID tableId);

  /**
   * Phiên đang mở mà nhân viên đã nhận điện thoại này, khi khách quét mã của bàn {@code tableId}.
   */
  @Query(
      """
      select s.id from TableSession s where s.closedAt is null and exists (
        select 1 from GuestRound r where r.sessionId = s.id and r.guestHash = :guestHash
          and r.tableId = :tableId and r.status = APPROVED)
      order by s.openedAt desc\
      """)
  List<UUID> findOpenIdsConfirmedFor(String guestHash, UUID tableId);

  /** Lượt ngồi vừa xong của điện thoại này, mới nhất trước. */
  @Query(
      """
      select s.id from TableSession s where s.closedAt > :since and exists (
        select 1 from GuestRound r where r.sessionId = s.id and r.guestHash = :guestHash
          and r.tableId = :tableId and r.status = APPROVED)
      order by s.closedAt desc\
      """)
  List<UUID> findIdsLeftBy(String guestHash, UUID tableId, Instant since);

  /** Chỉ lấy ID: phiên của bàn chính phải được khóa trước. */
  @Query(
      """
      select coalesce(s.mergedInto, s.id) from TableSession s
      where s.id = :id and s.storeId = :storeId\
      """)
  Optional<UUID> findRootId(UUID id, UUID storeId);

  List<TableSession> findAllByMergedIntoAndClosedAtIsNull(UUID rootId);

  boolean existsByOrderIdAndIdNot(UUID orderId, UUID id);

  Optional<TableSession> findByIdAndStoreId(UUID id, UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from TableSession s where s.id = :id and s.storeId = :storeId")
  Optional<TableSession> lock(UUID id, UUID storeId);
}

interface TableBookingRepository extends JpaRepository<TableBooking, UUID> {
  boolean existsByIdAndStoreId(UUID id, UUID storeId);

  boolean existsBySessionId(UUID sessionId);

  /** Yêu cầu chưa trả lời không nằm trong lịch. */
  @Query(
      """
      select b from TableBooking b
      where b.storeId = :storeId and b.businessDate = :date and b.status <> REQUESTED
      order by b.startsAt, b.id\
      """)
  List<TableBooking> findDay(UUID storeId, LocalDate date);

  @Query(
      """
      select b from TableBooking b
      where b.storeId = :storeId and b.status = REQUESTED and b.startsAt > :now
      order by b.startsAt, b.id\
      """)
  List<TableBooking> findRequested(UUID storeId, Instant now);

  @Query(
      """
      select count(b) from TableBooking b
      where b.storeId = :storeId and b.status = REQUESTED and b.startsAt > :now\
      """)
  long countRequested(UUID storeId, Instant now);

  @Query(
      """
      select count(b) from TableBooking b
      where b.storeId = :storeId and b.guestHash is not null and b.startsAt > :now
        and b.status in (REQUESTED, BOOKED) and (b.guestHash = :guestHash or b.phone = :phone)\
      """)
  long countOpenFrom(UUID storeId, String guestHash, @Nullable String phone, Instant now);

  List<TableBooking> findAllByGuestHashAndStoreIdOrderByCreatedAtDescIdDesc(
      String guestHash, UUID storeId, Limit limit);

  @Query(
      """
      select b from TableBooking b
      where b.storeId = :storeId and b.guestHash is not null and b.startsAt < :before
        and b.guestName <> :forgotten
      order by b.startsAt\
      """)
  List<TableBooking> findToForget(UUID storeId, Instant before, String forgotten, Limit limit);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select b from TableBooking b where b.id = :id and b.storeId = :storeId")
  Optional<TableBooking> lock(UUID id, UUID storeId);

  @Query(
      """
      select count(b) > 0 from TableBooking b
      where b.tableId = :tableId and b.id <> :except and b.status = BOOKED
        and b.startsAt < :to and b.endsAt > :from\
      """)
  boolean overlaps(UUID tableId, UUID except, Instant from, Instant to);

  @Query(
      """
      select count(b) > 0 from TableBooking b
      where b.tableId = :tableId and b.status = BOOKED and b.businessDate >= :today\
      """)
  boolean anyWaitingAt(UUID tableId, LocalDate today);

  /** Khách đặt sắp tới hoặc đang trễ, sớm nhất trước. */
  @Query(
      """
      select b from TableBooking b
      where b.storeId = :storeId and b.businessDate = :today and b.status = BOOKED
        and b.tableId is not null and b.startsAt < :before
      order by b.startsAt, b.id\
      """)
  List<TableBooking> soon(UUID storeId, LocalDate today, Instant before);
}
