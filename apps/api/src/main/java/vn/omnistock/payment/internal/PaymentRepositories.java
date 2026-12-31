package vn.omnistock.payment.internal;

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
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.ApprovalStatus;

interface CashDrawerRepository extends JpaRepository<CashDrawer, UUID> {
  List<CashDrawer> findAllByStoreIdOrderByNameAscIdAsc(UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select d from CashDrawer d where d.id = :id and d.storeId = :storeId")
  Optional<CashDrawer> lock(UUID id, UUID storeId);
}

/** Mọi thứ đổi tiền trong ngăn đều khóa ca trước, nên đóng ca luôn cộng đủ. */
interface CashShiftRepository extends JpaRepository<CashShift, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from CashShift s where s.id = :id and s.storeId = :storeId")
  Optional<CashShift> lock(UUID id, UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      select s from CashShift s
      where s.storeId = :storeId and s.cashierId = :cashierId and s.closedAt is null\
      """)
  Optional<CashShift> lockMine(UUID storeId, UUID cashierId);

  Optional<CashShift> findByStoreIdAndCashierIdAndClosedAtIsNull(UUID storeId, UUID cashierId);

  boolean existsByStoreIdAndCashierIdAndClosedAtIsNull(UUID storeId, UUID cashierId);

  boolean existsByDrawerIdAndClosedAtIsNull(UUID drawerId);

  @Query(
      """
      select s.countedCash - s.expectedCash from CashShift s
      where s.storeId = :storeId and s.cashierId = :cashierId and s.closedAt is not null
      order by s.closedAt desc, s.id\
      """)
  List<Long> differences(UUID storeId, UUID cashierId, Limit limit);

  /** Ca của ngày đó, kèm ca từ trước còn quên chưa đóng. */
  @Query(
      """
      select s from CashShift s where s.storeId = :storeId
        and (s.businessDate = :day or (s.businessDate < :day and s.closedAt is null))
      order by s.openedAt, s.id\
      """)
  List<CashShift> findForDay(UUID storeId, LocalDate day);

  @Query(
      """
      select s from CashShift s where s.storeId = :storeId
        and s.businessDate between :from and :to and s.closedAt is not null
      order by s.openedAt desc, s.id\
      """)
  List<CashShift> findClosed(UUID storeId, LocalDate from, LocalDate to);
}

interface CashRoundingRepository extends JpaRepository<CashRounding, UUID> {
  @Query("select r.unit from CashRounding r where r.storeId = :storeId")
  Optional<Integer> findUnit(UUID storeId);

  default int unit(UUID storeId) {
    return findUnit(storeId).orElse(0);
  }
}

interface CashMovementRepository extends JpaRepository<CashMovement, UUID> {
  List<CashMovement> findAllByShiftIdInOrderByCreatedAtAscIdAsc(Collection<UUID> shiftIds);

  List<CashMovement> findAllByStoreIdAndStatusOrderByCreatedAtAscIdAsc(
      UUID storeId, ApprovalStatus status);

  long countByStoreIdAndStatus(UUID storeId, ApprovalStatus status);

  @Query("select m.depositId from CashMovement m where m.id = :id and m.storeId = :storeId")
  Optional<UUID> findDepositId(UUID id, UUID storeId);

  @Query(
      """
      select new vn.omnistock.payment.internal.DepositEntryRepository$Held(
        m.depositId, sum(m.amount))
      from CashMovement m
      where m.depositId in :depositIds and m.kind = DEPOSIT_OUT and m.status = PENDING
      group by m.depositId\
      """)
  List<DepositEntryRepository.Held> waitingReturns(Collection<UUID> depositIds);

  /** Người giữ ca tự chi trong mức chủ quán cho, không ai duyệt. */
  @Query(
      """
      select coalesce(sum(m.amount), 0) from CashMovement m
      where m.shiftId = :shiftId and m.kind = PAY_OUT and m.decidedAt = m.createdAt\
      """)
  long spentWithoutApproval(UUID shiftId);

  @Query("select m.shiftId from CashMovement m where m.id = :id and m.storeId = :storeId")
  Optional<UUID> findShiftId(UUID id, UUID storeId);
}

interface PaymentRepository extends JpaRepository<Payment, UUID> {
  /**
   * @param total tiền mặt thật vào hay ra két: không gồm phần lẻ đã bớt và phần không thu bằng tiền
   *     mặt
   * @param onCredit bill khách ghi nợ trong ca, không tính nợ chuyển từ đơn cũ khi đổi hàng
   * @param byChannel sàn, đơn vị giao hàng thu hộ
   * @param byDeposit trừ vào cọc khách đã đưa từ trước
   */
  record ShiftTotal(
      UUID shiftId, long total, long roundedOff, long onCredit, long byChannel, long byDeposit) {}

  List<Payment> findAllByOrderIdAndStoreIdOrderByCreatedAtAscIdAsc(UUID orderId, UUID storeId);

  Optional<Payment> findByIdAndStoreId(UUID id, UUID storeId);

  List<Payment> findAllByReturnIdIn(Collection<UUID> returnIds);

  boolean existsByCourierIdAndCourierCodeAndOrderIdNot(
      UUID courierId, String courierCode, UUID orderId);

  /** Đơn vị giao hàng đang giữ tiền của đơn. */
  record Carrier(UUID orderId, String name) {}

  @Query(
      """
      select new vn.omnistock.payment.internal.PaymentRepository$Carrier(p.orderId, max(c.name))
      from Payment p join Courier c on c.id = p.courierId
      where p.orderId in :orderIds group by p.orderId\
      """)
  List<Carrier> carriers(Collection<UUID> orderIds);

  /** Mã vận đơn của các đơn trong sổ một đơn vị giao hàng. */
  record CourierCode(UUID orderId, String code) {}

  @Query(
      """
      select new vn.omnistock.payment.internal.PaymentRepository$CourierCode(
        p.orderId, max(p.courierCode))
      from Payment p
      where p.courierId = :courierId and p.courierCode is not null and p.orderId in :orderIds
      group by p.orderId\
      """)
  List<CourierCode> courierCodes(UUID courierId, Collection<UUID> orderIds);

  @Query(
      """
      select new vn.omnistock.payment.internal.PaymentRepository$ShiftTotal(
        p.shiftId,
        sum(case when p.method = CASH then p.amount - p.roundedOff else 0L end),
        sum(p.roundedOff),
        sum(case when p.method = CREDIT and p.returnId is null then p.amount else 0L end),
        sum(case when p.method in (CHANNEL, COURIER) then p.amount else 0L end),
        sum(case when p.method = DEPOSIT then p.amount else 0L end))
      from Payment p where p.shiftId in :shiftIds group by p.shiftId\
      """)
  List<ShiftTotal> totals(Collection<UUID> shiftIds);
}

interface RefundRepository extends JpaRepository<Refund, UUID> {
  List<Refund> findAllByPaymentIdInOrderByRequestedAtAscIdAsc(Collection<UUID> paymentIds);

  List<Refund> findAllByStoreIdAndStatusAndReturnIdIsNullOrderByRequestedAtAscIdAsc(
      UUID storeId, ApprovalStatus status);

  long countByStoreIdAndStatusAndReturnIdIsNull(UUID storeId, ApprovalStatus status);

  List<Refund> findAllByReturnIdOrderByIdAsc(UUID returnId);

  List<Refund> findAllByReturnIdIn(Collection<UUID> returnIds);

  /** Chỉ lần hoàn riêng; lần hoàn của phiếu trả hàng được quyết cùng phiếu. */
  @Query(
      """
      select r.orderId from Refund r
      where r.id = :id and r.storeId = :storeId and r.returnId is null\
      """)
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  /** Đã hoàn hoặc đang xin hoàn của một lần thu. */
  record PaymentTotal(UUID paymentId, long total, long roundedOff) {}

  @Query(
      """
      select new vn.omnistock.payment.internal.RefundRepository$PaymentTotal(
        r.paymentId, sum(r.amount), sum(r.roundedOff))
      from Refund r where r.orderId = :orderId and r.status <> REJECTED group by r.paymentId\
      """)
  List<PaymentTotal> notRejectedByPayment(UUID orderId);

  @Query(
      """
      select new vn.omnistock.payment.internal.PaymentRepository$ShiftTotal(
        r.shiftId, sum(r.amount - r.roundedOff - r.toDebt), sum(r.roundedOff), 0L, 0L, 0L)
      from Refund r where r.shiftId in :shiftIds and r.status = APPROVED group by r.shiftId\
      """)
  List<PaymentRepository.ShiftTotal> totals(Collection<UUID> shiftIds);
}

interface CourierRepository extends JpaRepository<Courier, UUID> {
  boolean existsByNameIgnoreCaseAndActiveTrueAndIdNot(String name, UUID id);

  /** Hai đơn ghi cùng một mã vận đơn phải lần lượt. */
  @Query(
      nativeQuery = true,
      value =
          """
          select count(*) from pg_advisory_xact_lock(hashtextextended(
            'courier:' || current_tenant_id() || ':' || cast(:courierId as text), 0))\
          """)
  long lockCodes(UUID courierId);
}

interface ChannelEntryRepository extends JpaRepository<ChannelEntry, Long> {
  /** {@code at}: lúc ghi lần đầu. */
  record Owed(UUID orderId, Instant at, long amount) {}

  record OrderCount(UUID payoutId, long orders) {}

  /** Đúng một trong {@code channel}, {@code courierId}. {@code oldest}: đơn lâu nhất chưa trả. */
  record Balance(
      @Nullable SalesChannel channel,
      @Nullable UUID courierId,
      long orders,
      long owed,
      Instant oldest) {}

  /** Hai lần đối soát cùng một sổ phải lần lượt, nếu không một đơn được trả hai lần. */
  @Query(
      nativeQuery = true,
      value =
          """
          select count(*) from pg_advisory_xact_lock(hashtextextended(
            'channel:' || current_tenant_id() || ':' || :storeId || ':' || :account, 0))\
          """)
  long lockBook(UUID storeId, String account);

  @Query(
      """
      select new vn.omnistock.payment.internal.ChannelEntryRepository$Balance(
        o.channel, o.courierId, count(*), sum(o.amount), min(o.at))
      from (
        select e.channel as channel, e.courierId as courierId, sum(e.amount) as amount, min(e.at) as at
        from ChannelEntry e where e.storeId = :storeId
        group by e.channel, e.courierId, e.orderId having sum(e.amount) <> 0) o
      group by o.channel, o.courierId order by sum(o.amount) desc\
      """)
  List<Balance> accounts(UUID storeId);

  @Query(
      """
      select new vn.omnistock.payment.internal.ChannelEntryRepository$Owed(
        e.orderId, min(e.at), sum(e.amount))
      from ChannelEntry e where e.storeId = :storeId and e.account = :account
      group by e.orderId having sum(e.amount) <> 0 order by min(e.at), e.orderId\
      """)
  List<Owed> owed(UUID storeId, String account, Limit limit);

  @Query(
      """
      select new vn.omnistock.payment.internal.ChannelEntryRepository$Owed(
        e.orderId, min(e.at), sum(e.amount))
      from ChannelEntry e
      where e.storeId = :storeId and e.account = :account and e.orderId in :orderIds
      group by e.orderId having sum(e.amount) <> 0 order by e.orderId\
      """)
  List<Owed> owed(UUID storeId, String account, Collection<UUID> orderIds);

  @Query("select e.orderId from ChannelEntry e where e.sourceId = :payoutId")
  List<UUID> ordersOf(UUID payoutId);

  @Query(
      """
      select new vn.omnistock.payment.internal.ChannelEntryRepository$Owed(
        e.orderId, e.at, e.amount)
      from ChannelEntry e where e.sourceId = :payoutId order by e.id\
      """)
  List<Owed> linesOf(UUID payoutId);

  @Query(
      """
      select new vn.omnistock.payment.internal.ChannelEntryRepository$OrderCount(
        e.sourceId, count(e))
      from ChannelEntry e where e.sourceId in :payoutIds group by e.sourceId\
      """)
  List<OrderCount> counts(Collection<UUID> payoutIds);
}

interface ChannelPayoutRepository extends JpaRepository<ChannelPayout, UUID> {
  List<ChannelPayout>
      findAllByStoreIdAndReversesIsNullAndPaidOnBetweenOrderByPaidOnDescCreatedAtDesc(
          UUID storeId, LocalDate from, LocalDate to);

  List<ChannelPayout> findAllByReversesIn(Collection<UUID> payoutIds);

  boolean existsByReverses(UUID payoutId);
}

interface DepositRepository extends JpaRepository<Deposit, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select d from Deposit d where d.id = :id and d.storeId = :storeId")
  Optional<Deposit> lock(UUID id, UUID storeId);

  /** Còn giữ tiền, đang chờ trả, hoặc vừa xong. */
  @Query(
      """
      select d from Deposit d
      where d.storeId = :storeId
        and ((select sum(e.amount) from DepositEntry e where e.depositId = d.id) > 0
          or exists (select 1 from DepositEntry e where e.depositId = d.id and e.at >= :since))
      order by d.createdAt desc, d.id\
      """)
  List<Deposit> findCurrent(UUID storeId, Instant since, Limit limit);

  @Query(
      """
      select distinct d.bookingId from Deposit d
      where d.storeId = :storeId and d.bookingId is not null
        and (select sum(e.amount) from DepositEntry e where e.depositId = d.id) > 0\
      """)
  List<UUID> findBookingsHeld(UUID storeId);

  @Query(
      """
      select d from Deposit d
      where d.storeId = :storeId and d.createdAt < :before and d.guestName <> :forgotten
        and (select sum(e.amount) from DepositEntry e where e.depositId = d.id) = 0
        and not exists (select 1 from DepositEntry e where e.depositId = d.id and e.at >= :before)
        and not exists (
          select 1 from CashMovement m where m.depositId = d.id and m.status = PENDING)
      order by d.createdAt, d.id\
      """)
  List<Deposit> findToForget(UUID storeId, Instant before, String forgotten, Limit limit);
}

interface DepositEntryRepository extends JpaRepository<DepositEntry, Long> {
  record Held(UUID depositId, long amount) {}

  List<DepositEntry> findAllByDepositIdInOrderByIdAsc(Collection<UUID> depositIds);

  boolean existsByDepositIdAndKind(UUID depositId, DepositEntry.DepositStep kind);

  @Query("select coalesce(sum(e.amount), 0L) from DepositEntry e where e.depositId = :depositId")
  long left(UUID depositId);
}

interface ChannelImportRepository extends JpaRepository<ChannelImport, UUID> {}
