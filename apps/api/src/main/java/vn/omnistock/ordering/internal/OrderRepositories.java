package vn.omnistock.ordering.internal;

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
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.ApprovalStatus;

interface SalesOrderRepository extends JpaRepository<SalesOrder, UUID> {
  Optional<SalesOrder> findByIdAndStoreId(UUID id, UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from SalesOrder o where o.id = :id")
  Optional<SalesOrder> lock(UUID id);

  @Query(
      """
      select o.label from SalesOrder o
      where o.storeId = :storeId and o.status = OPEN and o.businessDate <= :day
      order by o.businessDate, o.id\
      """)
  List<String> findOpenLabels(UUID storeId, LocalDate day, Limit limit);

  /** Chỉ lấy ID: phải khóa bill chính trước rồi mới được đọc. */
  @Query(
      "select coalesce(o.mainId, o.id) from SalesOrder o where o.id = :id and o.storeId = :storeId")
  Optional<UUID> findMainId(UUID id, UUID storeId);

  /** Các bill đang mở ngoài bill chính. Nơi gọi đã khóa bill chính. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from SalesOrder o where o.mainId in :mainIds and o.status = OPEN order by o.id")
  List<SalesOrder> lockOthers(Collection<UUID> mainIds);

  @Query(
      """
      select o from SalesOrder o
      where o.status = OPEN and (o.id in :mainIds or o.mainId in :mainIds)
      order by case when o.mainId is null then 0 else 1 end, o.label, o.billNo, o.id\
      """)
  List<SalesOrder> findOpenGroups(Collection<UUID> mainIds);

  /** Bill mở và bill đã xong: đóng bớt bill không được làm mới hạn mức giảm giá. */
  @Query(
      """
      select o from SalesOrder o
      where o.status in (OPEN, COMPLETED) and (o.id in :mainIds or o.mainId in :mainIds)\
      """)
  List<SalesOrder> findCountedGroups(Collection<UUID> mainIds);

  @Query(
      """
      select o from SalesOrder o
      where o.status = COMPLETED and (o.id = :mainId or o.mainId = :mainId)
      order by o.closedAt, o.id\
      """)
  List<SalesOrder> findCompleted(UUID mainId);

  @Query(
      """
      select o.id from SalesOrder o
      where o.id in :orderIds and (o.id = :mainId or o.mainId = :mainId)\
      """)
  List<UUID> findInGroup(UUID mainId, Collection<UUID> orderIds);

  @Query("select max(o.billNo) from SalesOrder o where o.id = :mainId or o.mainId = :mainId")
  int lastBillNo(UUID mainId);

  List<SalesOrder> findAllByQuoteIdOrderByOpenedAtDescIdDesc(UUID quoteId);

  record OrderSite(UUID orderId, String site) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$OrderSite(o.id, q.title)
      from SalesOrder o join SalesQuote q on q.id = o.quoteId where o.id in :orderIds\
      """)
  List<OrderSite> findSites(Collection<UUID> orderIds);

  @Query("select o from SalesOrder o where o.appointmentId in :ids and o.status <> CANCELLED")
  List<SalesOrder> findOfAppointments(Collection<UUID> ids);

  List<SalesOrder> findAllByStoreIdAndBusinessDateOrderByOpenedAtDescIdDesc(
      UUID storeId, LocalDate day, Limit limit);

  List<SalesOrder> findAllByStoreIdAndStatusOrderByOpenedAtAscIdAsc(
      UUID storeId, OrderStatus status, Limit limit);

  /** Đơn còn ít nhất một dòng của các món này, mới nhất trước. */
  @Query(
      """
      select o from SalesOrder o
      where o.storeId = :storeId and o.businessDate between :from and :to
        and exists (select 1 from OrderLine l where l.orderId = o.id and l.status <> VOIDED
          and l.itemId in :itemIds and l.name in :names)
      order by o.openedAt desc, o.id desc\
      """)
  List<SalesOrder> findSelling(
      UUID storeId,
      LocalDate from,
      LocalDate to,
      Collection<UUID> itemIds,
      Collection<String> names,
      Limit limit);

  /**
   * Đơn chưa hủy đã dùng mã này. App giao đồ ăn quay vòng mã ngắn, nên chỉ xét trong ngày của một
   * cửa hàng.
   */
  @Query(
      """
      select o from SalesOrder o
      where o.channel = :channel and o.channelCode = :code and o.status <> CANCELLED
        and (o.channel not in (GRABFOOD, SHOPEEFOOD)
          or (o.storeId = :storeId and o.businessDate = :day))
      order by o.openedAt limit 1\
      """)
  Optional<SalesOrder> findWithCode(UUID storeId, SalesChannel channel, String code, LocalDate day);

  /** Đơn chưa hủy của sàn bán hàng, mã không quay vòng. */
  @Query(
      """
      select o from SalesOrder o
      where o.channel = :channel and o.channelCode in :codes and o.status <> CANCELLED\
      """)
  List<SalesOrder> findWithCodes(SalesChannel channel, Collection<String> codes);

  /** Cấp số tiếp theo. Dòng đếm bị khóa tới hết transaction, nên số liên tục và không trùng. */
  @Query(
      nativeQuery = true,
      value =
          """
          insert into order_number (store_id, business_date, last) values (:storeId, :day, 1)
          on conflict (tenant_id, store_id, business_date)
            do update set last = order_number.last + 1
          returning last\
          """)
  int nextNumber(UUID storeId, LocalDate day);

  long countByStoreIdAndBusinessDateAndStatus(UUID storeId, LocalDate day, OrderStatus status);

  record Adjustments(long discount, long serviceFee, long surcharge, long time) {}

  /** Của các đơn đã hoàn tất trong ngày. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$Adjustments(
        coalesce(sum(o.discount), 0L), coalesce(sum(o.serviceFee), 0L),
        coalesce(sum(o.surchargeDue - o.timeCharge), 0L), coalesce(sum(o.timeCharge), 0L))
      from SalesOrder o
      where o.storeId = :storeId and o.businessDate = :day and o.status = COMPLETED\
      """)
  Adjustments dayAdjustments(UUID storeId, LocalDate day);

  /** Số bán của một đơn đã hoàn tất: sau giảm giá, gồm phí dịch vụ và phụ thu bàn. */
  record Closed(Instant at, long sales) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$Closed(
        o.closedAt, coalesce(sum(l.unitPrice * l.quantity), 0L) - o.discount + o.serviceFee
          + o.surchargeDue)
      from SalesOrder o left join OrderLine l on l.orderId = o.id and l.status <> VOIDED
      where o.storeId = :storeId and o.businessDate = :day and o.status = COMPLETED
      group by o.id, o.closedAt, o.discount, o.serviceFee, o.surchargeDue
      order by o.closedAt\
      """)
  List<Closed> closedOn(UUID storeId, LocalDate day);

  @Query(
      """
      select new vn.omnistock.ordering.Orders$Sold(o.id, o.businessDate,
        coalesce(sum(l.unitPrice * l.quantity), 0L) - o.discount + o.serviceFee + o.surchargeDue)
      from SalesOrder o left join OrderLine l on l.orderId = o.id and l.status <> VOIDED
      where o.storeId = :storeId and o.businessDate between :from and :to and o.status = COMPLETED
      group by o.id, o.businessDate, o.closedAt, o.discount, o.serviceFee, o.surchargeDue
      order by o.businessDate desc, o.closedAt desc, o.id\
      """)
  List<Orders.Sold> soldBetween(UUID storeId, LocalDate from, LocalDate to);

  /**
   * Các đơn hoàn tất cùng ngày, giờ đóng, loại, kênh và người mở. {@code gross}: trước khi giảm
   * giá.
   */
  record Slice(
      LocalDate day,
      int hour,
      OrderKind kind,
      SalesChannel channel,
      UUID openedBy,
      long orders,
      long gross,
      long discount,
      long serviceFee,
      long surcharge,
      long time) {}

  default List<Slice> slices(UUID storeId, LocalDate from, LocalDate to) {
    return slices(storeId, from, to, Instant.now());
  }

  /** Cộng từng đơn trước rồi mới gộp, để số giảm và hoàn của đơn không bị nhân theo số dòng món. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$Slice(
        s.day, s.hour, s.kind, s.channel, s.openedBy,
        count(*), sum(s.gross), sum(s.discount), sum(s.serviceFee), sum(s.surcharge),
        sum(s.time))
      from (
        select o.businessDate as day,
          cast(sql('extract(hour from ? at time zone ''Asia/Ho_Chi_Minh'')', o.closedAt) as Integer)
            as hour,
          o.kind as kind, o.channel as channel, o.openedBy as openedBy, o.discount as discount,
          o.serviceFee as serviceFee, o.surchargeDue - o.timeCharge as surcharge,
          o.timeCharge as time,
          (select coalesce(sum(l.unitPrice * l.quantity), 0L) from OrderLine l
            where l.orderId = o.id and l.status <> VOIDED) as gross
        from SalesOrder o
        where o.storeId = :storeId and o.businessDate between :from and :to
          and o.status = COMPLETED and o.closedAt <= :until) s
      group by s.day, s.hour, s.kind, s.channel, s.openedBy\
      """)
  List<Slice> slices(UUID storeId, LocalDate from, LocalDate to, Instant until);

  record Seated(UUID mainId, int guests) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$Seated(o.id, o.guests)
      from SalesOrder o where o.id in :mainIds and o.guests is not null\
      """)
  List<Seated> findGuests(Collection<UUID> mainIds);

  /** Bàn có đơn hoàn tất trong kỳ; {@code sales} chỉ cộng các bàn đã ghi số khách. */
  record TableSum(long tables, long counted, long sales) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$TableSum(
        count(distinct s.main), count(distinct case when s.guests is not null then s.main end),
        coalesce(sum(case when s.guests is not null then s.sales else 0L end), 0L))
      from (
        select m.id as main, m.guests as guests,
          (select coalesce(sum(l.unitPrice * l.quantity), 0L) from OrderLine l
            where l.orderId = o.id and l.status <> VOIDED)
            - o.discount + o.serviceFee + o.surchargeDue as sales
        from SalesOrder o join SalesOrder m on m.id = coalesce(o.mainId, o.id)
        where o.storeId = :storeId and o.businessDate between :from and :to
          and o.status = COMPLETED and o.kind = DINE_IN) s\
      """)
  TableSum tableSum(UUID storeId, LocalDate from, LocalDate to);

  @Query(
      """
      select coalesce(sum(m.guests), 0L) from SalesOrder m
      where m.storeId = :storeId and m.guests is not null
        and exists (
          select 1 from SalesOrder o
          where (o.id = m.id or o.mainId = m.id) and o.status = COMPLETED
            and o.businessDate between :from and :to)\
      """)
  long guestSum(UUID storeId, LocalDate from, LocalDate to);

  /** Bán được của một cửa hàng trong một tháng, cùng cách tính với {@link #slices}. */
  record MonthSales(UUID storeId, int month, long orders, long sales) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesOrderRepository$MonthSales(
        s.storeId, s.month, count(*), sum(s.sales))
      from (
        select o.storeId as storeId, cast(extract(month from o.businessDate) as Integer) as month,
          (select coalesce(sum(l.unitPrice * l.quantity), 0L) from OrderLine l
            where l.orderId = o.id and l.status <> VOIDED)
            - o.discount + o.serviceFee + o.surchargeDue as sales
        from SalesOrder o
        where o.businessDate between :from and :to and o.status = COMPLETED) s
      group by s.storeId, s.month\
      """)
  List<MonthSales> monthSales(LocalDate from, LocalDate to);
}

interface OrderReturnRepository extends JpaRepository<OrderReturn, UUID> {
  /** Chỉ lấy ID: phải khóa đơn trước rồi mới được đọc phiếu. */
  @Query("select r.orderId from OrderReturn r where r.id = :id and r.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  Optional<OrderReturn> findByIdAndStoreId(UUID id, UUID storeId);

  List<OrderReturn> findAllByOrderIdOrderByRequestedAtAscIdAsc(UUID orderId);

  List<OrderReturn> findAllByOrderIdOrExchangeOrderIdOrderByRequestedAtAscIdAsc(
      UUID orderId, UUID exchangeOrderId);

  List<OrderReturn> findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
      UUID storeId, ApprovalStatus status);

  long countByStoreIdAndStatus(UUID storeId, ApprovalStatus status);

  /** Dịch vụ khách trả lại, theo ngày hoàn tiền; {@code amount} là số đã hoàn. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$SoldLine(
        o.id, o.label, o.billNo, f.businessDate, o.discount, l.id, l.itemId, l.name, x.quantity,
        x.amount, l.giftId, l.service, l.workerId, l.workerName, l.commissionPercent)
      from OrderReturn r join r.lines x join OrderLine l on l.id = x.lineId
        join SalesOrder o on o.id = r.orderId join SalesRefund f on f.id = r.id
      where r.storeId = :storeId and f.businessDate between :from and :to and l.service = true
      order by f.at, r.id, l.id\
      """)
  List<OrderLineRepository.SoldLine> servicesBack(UUID storeId, LocalDate from, LocalDate to);

  record Back(UUID orderId, UUID lineId, long amount, Instant decidedAt) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderReturnRepository$Back(
        r.orderId, x.lineId, x.amount, r.decidedAt)
      from OrderReturn r join r.lines x where r.orderId in :orderIds and r.status = APPROVED\
      """)
  List<Back> back(Collection<UUID> orderIds);
}

interface SalesRefundRepository extends JpaRepository<SalesRefund, UUID> {
  @Query(
      """
      select coalesce(sum(r.amount), 0L) from SalesRefund r
      where r.storeId = :storeId and r.businessDate between :from and :to\
      """)
  long total(UUID storeId, LocalDate from, LocalDate to);

  @Query(
      """
      select coalesce(sum(r.amount), 0L) from SalesRefund r
      where r.businessDate between :from and :to\
      """)
  long total(LocalDate from, LocalDate to);

  record Loose(UUID orderId, long amount, LocalDate date, Instant at) {}

  /** Tiền hoàn không kèm phiếu trả, của các đơn có dịch vụ. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesRefundRepository$Loose(
        f.orderId, f.amount, f.businessDate, f.at)
      from SalesRefund f
      where f.storeId = :storeId and f.businessDate between :from and :to
        and not exists (select 1 from OrderReturn r where r.id = f.id)
        and exists (select 1 from OrderLine l
          where l.orderId = f.orderId and l.service = true and l.status <> VOIDED)
      order by f.at, f.id\
      """)
  List<Loose> looseOnServices(UUID storeId, LocalDate from, LocalDate to);

  @Query("select coalesce(sum(r.withoutGoods), 0L) from SalesRefund r where r.orderId = :orderId")
  long withoutGoods(UUID orderId);
}

interface BillMoveRepository extends JpaRepository<BillMove, UUID> {}

interface DiscountPolicyRepository extends JpaRepository<DiscountPolicy, UUID> {}

interface ServiceChargeRepository extends JpaRepository<ServiceCharge, UUID> {
  default int percent(UUID storeId) {
    return findById(storeId).map(ServiceCharge::percent).orElse(0);
  }
}

interface RevenueMarkRepository extends JpaRepository<RevenueMark, Integer> {
  Optional<RevenueMark> findFirstByYearLessThanEqualOrderByYearDesc(int year);
}

interface OrderDiscountRepository extends JpaRepository<OrderDiscount, UUID> {
  @Query("select d.orderId from OrderDiscount d where d.id = :id and d.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  /** Khoản giảm toàn đơn: mỗi đơn nhiều nhất một khoản tay hoặc voucher, và một lần dùng điểm. */
  @Query(
      """
      select d from OrderDiscount d
      where d.orderId in :orderIds and d.lineId is null and d.status = :status\
      """)
  List<OrderDiscount> findWholes(Collection<UUID> orderIds, DiscountStatus status);

  @Query(
      """
      select count(d) > 0 from OrderDiscount d
      where d.orderId = :orderId and d.lineId is null and d.status in (PENDING, APPROVED)\
      """)
  boolean existsWhole(UUID orderId);

  @Query(
      """
      select count(d) > 0 from OrderDiscount d
      where d.orderId = :orderId and d.lineId is null and d.status in (PENDING, APPROVED)
        and (case when d.kind = POINTS then true else false end) = :points\
      """)
  boolean existsWhole(UUID orderId, boolean points);

  @Query(
      """
      select d from OrderDiscount d
      where d.orderId = :orderId and d.status in (PENDING, APPROVED) order by d.requestedAt, d.id\
      """)
  List<OrderDiscount> findCurrent(UUID orderId);

  /** Voucher chỉ giảm một số món, trên các đơn trong kỳ. */
  @Query(
      """
      select d from OrderDiscount d join SalesOrder o on o.id = d.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and d.status = APPROVED and d.itemIds is not null\
      """)
  List<OrderDiscount> findNarrow(UUID storeId, LocalDate from, LocalDate to);

  boolean existsByLineIdAndStatus(UUID lineId, DiscountStatus status);

  boolean existsByOrderIdAndStatus(UUID orderId, DiscountStatus status);

  /** Các khoản có hiệu lực được duyệt sau lần in tạm tính đầu tiên, trên mọi bill của bàn. */
  @Query(
      """
      select d from OrderDiscount d join SalesOrder o on o.id = d.orderId
      where (o.id = :mainId or o.mainId = :mainId) and d.status = APPROVED and d.decidedAt > (
        select min(p.occurredAt) from OrderEvent p
        where p.orderId = o.id and p.kind = BILL_PRINTED)
      order by d.decidedAt, d.id\
      """)
  List<OrderDiscount> approvedAfterBill(UUID mainId);

  List<OrderDiscount> findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
      UUID storeId, DiscountStatus status);
}

interface WarrantyRepository extends JpaRepository<Warranty, UUID> {
  List<Warranty> findAllByOrderIdAndVoidedAtIsNullOrderByRecordedAtAscIdAsc(UUID orderId);

  List<Warranty> findAllByStoreIdAndSerialAndVoidedAtIsNull(UUID storeId, String serial);

  List<Warranty> findAllByReturnIdAndVoidedAtIsNull(UUID returnId);

  Optional<Warranty> findBySerialAndItemIdAndVoidedAtIsNull(String serial, UUID itemId);

  /** Chỉ lấy ID: phải khóa đơn trước rồi mới được đọc. */
  @Query("select w.orderId from Warranty w where w.id = :id and w.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);
}

interface OrderBuffetRepository extends JpaRepository<OrderBuffet, UUID> {
  /** Nơi gọi đã khóa bill. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select b from OrderBuffet b where b.orderId = :mainId")
  Optional<OrderBuffet> lock(UUID mainId);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderBuffet$Terms(
        b.planId, b.categoryIds, b.endsAt, b.lastOrderMinutes)
      from OrderBuffet b where b.orderId = :mainId and b.droppedAt is null\
      """)
  Optional<OrderBuffet.Terms> peek(UUID mainId);

  List<OrderBuffet> findAllByOrderIdInAndDroppedAtIsNull(Collection<UUID> mainIds);
}

interface BuffetExtensionRepository extends JpaRepository<BuffetExtension, UUID> {}

interface OrderRoundRepository extends JpaRepository<OrderRound, UUID> {}

interface OrderLineRepository extends JpaRepository<OrderLine, UUID> {
  record Totals(UUID orderId, long items, long gross, long waiting, long ready) {}

  /** {@code gross}: các đơn đã hoàn tất, trước khi giảm giá. */
  record DayTotals(long gross, long cancelledItems, long cancelledAmount, long wastedAmount) {}

  List<OrderLine> findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(UUID orderId);

  List<OrderLine> findAllByOrderIdInOrderBySentAtAscPositionAscIdAsc(Collection<UUID> orderIds);

  List<OrderLine> findAllByRoundIdAndStoreId(UUID roundId, UUID storeId);

  List<OrderLine> findAllByRoundIdIn(Collection<UUID> roundIds);

  List<OrderLine> findAllByStoreIdAndGoodsFalseAndStatusInOrderBySentAtAscPositionAscIdAsc(
      UUID storeId, Collection<LineStatus> statuses);

  /** Chỉ lấy ID: phải khóa đơn trước rồi mới được đọc dòng. */
  @Query("select l.orderId from OrderLine l where l.id = :id and l.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  /** Đọc sau khi khóa đơn: trong lúc chờ khóa, món có thể đã sang bill khác. */
  default OrderLine findLocked(UUID id, UUID orderId) {
    var line = findById(id).orElseThrow(BusinessException::notFound);
    if (!line.orderId().equals(orderId)) {
      throw BusinessException.conflict(
          "LINE_CHANGED", line.name() + " vừa chuyển sang bill khác, hãy bấm lại");
    }
    return line;
  }

  /** Tên lúc bán; một món đổi tên thì có nhiều dòng. */
  record SoldName(UUID itemId, String name) {}

  @Query(
      """
      select distinct new vn.omnistock.ordering.internal.OrderLineRepository$SoldName(
        l.itemId, l.name)
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to and l.status <> VOIDED\
      """)
  List<SoldName> soldNames(UUID storeId, LocalDate from, LocalDate to);

  record Matched(UUID orderId, String name, long quantity) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$Matched(
        l.orderId, l.name, sum(l.quantity))
      from OrderLine l
      where l.orderId in :orderIds and l.status <> VOIDED
        and l.itemId in :itemIds and l.name in :names
      group by l.orderId, l.name order by l.name\
      """)
  List<Matched> matched(
      Collection<UUID> orderIds, Collection<UUID> itemIds, Collection<String> names);

  record TicketCount(UUID mainId, long tickets) {}

  /** Số vé buffet của bàn, trên mọi bill kể cả bill đã trả. Bàn không có vé thì không có dòng. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$TicketCount(
        coalesce(o.mainId, o.id), sum(l.quantity))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where (o.id in :mainIds or o.mainId in :mainIds) and coalesce(o.mainId, o.id) in :mainIds
        and l.buffetPlanId is not null and l.listPrice is null and l.status <> VOIDED
      group by coalesce(o.mainId, o.id)\
      """)
  List<TicketCount> ticketCounts(Collection<UUID> mainIds);

  @Query(
      """
      select l from OrderLine l join SalesOrder o on o.id = l.orderId
      where (o.id = :mainId and o.mainId is null or o.mainId = :mainId)
        and l.buffetPlanId is not null and l.listPrice is null and l.status <> VOIDED
      order by l.id\
      """)
  List<OrderLine> tickets(UUID mainId);

  @Query(
      """
      select coalesce(sum(l.quantity), 0L) from OrderLine l join SalesOrder o on o.id = l.orderId
      where (o.id = :mainId and o.mainId is null or o.mainId = :mainId) and o.status = COMPLETED
        and l.buffetPlanId is not null and l.listPrice is null and l.status <> VOIDED\
      """)
  long ticketsInClosedBills(UUID mainId);

  /** Món theo vé đã gọi, kể cả món hủy sau khi đã nấu. */
  @Query(
      """
      select count(l) from OrderLine l join SalesOrder o on o.id = l.orderId
      where (o.id = :mainId and o.mainId is null or o.mainId = :mainId)
        and l.listPrice is not null and (l.status <> VOIDED or l.wasted = true)\
      """)
  long dishesInTicket(UUID mainId);

  @Query(
      """
      select count(l) from OrderLine l join SalesOrder o on o.id = l.orderId
      where (o.id = :mainId and o.mainId is null or o.mainId = :mainId) and l.status <> VOIDED\
      """)
  long countCharged(UUID mainId);

  /** Vé và món theo vé đã bán trong kỳ, theo loại vé. */
  record BuffetSum(UUID planId, long tickets, long amount, long dishes) {}

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$BuffetSum(l.buffetPlanId,
        sum(case when l.listPrice is null then l.quantity else 0 end),
        sum(case when l.listPrice is null and l.giftId is null
              then l.unitPrice * l.quantity else 0L end),
        sum(case when l.listPrice is not null then l.quantity else 0 end))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and l.status <> VOIDED and l.buffetPlanId is not null
      group by l.buffetPlanId order by 3 desc, l.buffetPlanId\
      """)
  List<BuffetSum> buffetsSold(UUID storeId, LocalDate from, LocalDate to);

  record Dish(UUID itemId, long quantity, long measured, long extras) {}

  /** Món theo vé đã gọi trong kỳ; {@code extras} là tiền tùy chọn khách trả thêm. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$Dish(l.itemId,
        sum(l.quantity), sum(coalesce(l.measured, 0)),
        sum(case when l.giftId is null then l.unitPrice * l.quantity else 0L end))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and l.status <> VOIDED and l.listPrice is not null
      group by l.itemId order by l.itemId\
      """)
  List<Dish> ticketDishes(UUID storeId, LocalDate from, LocalDate to);

  record Origin(UUID lineId, String label) {}

  /** Các món gọi ở bàn khác rồi được dồn về đơn này. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$Origin(l.id, o.label)
      from OrderLine l join OrderRound r on r.id = l.roundId join SalesOrder o on o.id = r.orderId
      where l.orderId = :orderId and r.orderId <> :orderId and o.label <> :label\
      """)
  List<Origin> origins(UUID orderId, String label);

  @Query(
      """
      select coalesce(sum(l.unitPrice * l.quantity), 0L) from OrderLine l
      where l.orderId = :orderId and l.status <> VOIDED\
      """)
  long gross(UUID orderId);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderPricing$ItemCharge(l.orderId, l.itemId,
        coalesce(sum(l.unitPrice * l.quantity), 0L),
        coalesce(sum(case when l.giftId is not null then l.unitPrice * l.quantity else 0L end), 0L))
      from OrderLine l where l.orderId in :orderIds and l.status <> VOIDED
      group by l.orderId, l.itemId\
      """)
  List<OrderPricing.ItemCharge> charges(Collection<UUID> orderIds);

  List<OrderLine> findAllByGiftId(UUID giftId);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$Totals(l.orderId,
        sum(case when l.status <> VOIDED then l.quantity else 0 end),
        sum(case when l.status <> VOIDED then l.unitPrice * l.quantity else 0L end),
        sum(case when l.status in (SENT, PREPARING) then l.quantity else 0 end),
        sum(case when l.status = READY then l.quantity else 0 end))
      from OrderLine l where l.orderId in :orderIds group by l.orderId\
      """)
  List<Totals> totals(Collection<UUID> orderIds);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$DayTotals(
        coalesce(sum(case when l.status <> VOIDED and o.status = COMPLETED
                          then l.unitPrice * l.quantity else 0L end), 0L),
        coalesce(sum(case when l.status = VOIDED and l.replaced = false
                          then l.quantity else 0 end), 0L),
        coalesce(sum(case when l.status = VOIDED and l.replaced = false
                          then l.unitPrice * l.quantity else 0L end), 0L),
        coalesce(sum(case when l.wasted = true then l.unitPrice * l.quantity else 0L end), 0L))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to\
      """)
  DayTotals dayTotals(UUID storeId, LocalDate from, LocalDate to);

  /** {@code inTicket}: gồm cả món theo vé buffet, giá 0. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesReport$ItemRow(l.itemId,
        cast(sql('(?)[1]', array_agg(l.name) within group (order by l.sentAt desc, l.id desc))
          as String),
        sum(case when l.giftId is null then l.quantity else 0 end),
        sum(case when l.giftId is null then l.unitPrice * l.quantity else 0L end),
        sum(case when l.giftId is not null then l.quantity else 0 end),
        sum(case when l.giftId is not null then l.unitPrice * l.quantity else 0L end),
        sum(case when l.giftId is null then coalesce(l.measured, 0) else 0 end),
        sum(case when l.giftId is not null then coalesce(l.measured, 0) else 0 end),
        max(l.measure))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and l.status <> VOIDED
        and (:inTicket = true or l.listPrice is null)
      group by l.itemId
      order by 4 desc, 3 desc, l.itemId\
      """)
  List<SalesReport.ItemRow> itemsSold(UUID storeId, LocalDate from, LocalDate to, boolean inTicket);

  /**
   * @param giftId món tặng thì khách không trả
   * @param discount khoản giảm của cả đơn, gồm món tặng
   */
  record SoldLine(
      UUID orderId,
      String label,
      int billNo,
      LocalDate date,
      long discount,
      UUID lineId,
      UUID itemId,
      String name,
      int quantity,
      long amount,
      @Nullable UUID giftId,
      boolean service,
      @Nullable UUID workerId,
      @Nullable String workerName,
      @Nullable Integer percent) {
    /** Cùng dòng, ghi vào ngày hoàn tiền. */
    SoldLine on(LocalDate day) {
      return new SoldLine(
          orderId,
          label,
          billNo,
          day,
          discount,
          lineId,
          itemId,
          name,
          quantity,
          amount,
          giftId,
          service,
          workerId,
          workerName,
          percent);
    }
  }

  /** Mọi dòng của các đơn có dịch vụ: phải đủ cả đơn mới chia được khoản giảm. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$SoldLine(
        o.id, o.label, o.billNo, o.businessDate, o.discount, l.id, l.itemId, l.name, l.quantity,
        l.unitPrice * l.quantity, l.giftId, l.service, l.workerId, l.workerName, l.commissionPercent)
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and l.status <> VOIDED and exists (
          select 1 from OrderLine s
          where s.orderId = o.id and s.service = true and s.status <> VOIDED)
      order by o.closedAt, o.id, l.sentAt, l.position, l.id\
      """)
  List<SoldLine> soldWithServices(UUID storeId, LocalDate from, LocalDate to);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$SoldLine(
        o.id, o.label, o.billNo, o.businessDate, o.discount, l.id, l.itemId, l.name, l.quantity,
        l.unitPrice * l.quantity, l.giftId, l.service, l.workerId, l.workerName, l.commissionPercent)
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.id in :orderIds and l.status <> VOIDED
      order by o.id, l.sentAt, l.position, l.id\
      """)
  List<SoldLine> soldIn(Collection<UUID> orderIds);

  record GroupSaving(String group, UUID openedBy, long orders, long saved) {
    GroupSaving plus(GroupSaving other) {
      return new GroupSaving(group, openedBy, orders + other.orders, saved + other.saved);
    }
  }

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$GroupSaving(
        o.priceGroupName, o.openedBy, count(distinct o.id), sum(l.groupSaved * l.quantity))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate between :from and :to
        and o.status = COMPLETED and o.priceGroupName is not null and l.status <> VOIDED
      group by o.priceGroupName, o.openedBy
      """)
  List<GroupSaving> groupSavings(UUID storeId, LocalDate from, LocalDate to);

  record GroupSales(UUID openedBy, long orders, long saved) {}

  /** Bill theo giá nhóm của một khách trong ngày, theo người lập; không kể chuyến của báo giá. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$GroupSales(
        o.openedBy, count(distinct o.id), sum(l.groupSaved * l.quantity))
      from OrderLine l join SalesOrder o on o.id = l.orderId
      where o.storeId = :storeId and o.businessDate = :day and o.buyerId = :customerId
        and o.status = COMPLETED and o.priceGroupName is not null and o.quoteId is null
        and l.status <> VOIDED
      group by o.openedBy\
      """)
  List<GroupSales> groupPricedOn(UUID storeId, UUID customerId, LocalDate day);

  /** Số bớt của hàng khách trả lại, số âm, theo ngày hoàn tiền. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderLineRepository$GroupSaving(
        o.priceGroupName, o.openedBy, 0L, -sum(l.groupSaved * x.quantity))
      from OrderReturn r join r.lines x join OrderLine l on l.id = x.lineId
        join SalesOrder o on o.id = r.orderId join SalesRefund f on f.id = r.id
      where r.storeId = :storeId and f.businessDate between :from and :to
        and o.priceGroupName is not null and l.groupSaved <> 0
      group by o.priceGroupName, o.openedBy\
      """)
  List<GroupSaving> groupSavingsBack(UUID storeId, LocalDate from, LocalDate to);
}

interface CancelRequestRepository extends JpaRepository<CancelRequest, UUID> {
  record PendingCount(UUID orderId, long count) {}

  record Cancelled(UUID requestedBy, UUID decidedBy, long amount) {}

  List<CancelRequest> findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
      UUID storeId, ApprovalStatus status);

  List<CancelRequest> findAllByOrderIdAndStatus(UUID orderId, ApprovalStatus status);

  boolean existsByOrderIdAndStatusAndAppliedAtIsNull(UUID orderId, ApprovalStatus status);

  boolean existsByLineIdAndStatus(UUID lineId, ApprovalStatus status);

  /** Số lần người này hủy trước ở cửa hàng trong ngày. */
  @Query(
      """
      select count(r) from CancelRequest r join SalesOrder o on o.id = r.orderId
      where r.storeId = :storeId and r.requestedBy = :person and r.appliedAt is not null
        and o.businessDate = :day\
      """)
  long countApplied(UUID storeId, UUID person, LocalDate day);

  /** Tiền món đã hủy trước trong ngày mà quản lý xem lại rồi không đồng ý. */
  @Query(
      """
      select coalesce(sum(l.unitPrice * l.quantity), 0)
      from CancelRequest r join OrderLine l on l.id = r.lineId
        join SalesOrder o on o.id = r.orderId
      where r.storeId = :storeId and r.appliedAt is not null and r.status = REJECTED
        and o.businessDate = :day\
      """)
  long refusedAfterCancel(UUID storeId, LocalDate day);

  /**
   * Các món đã duyệt hủy kể từ lần in tạm tính đầu tiên, trên mọi bill của bàn: tách bill không
   * được chia nhỏ con số mà luật R1 xét.
   */
  @Query(
      """
      select new vn.omnistock.ordering.internal.CancelRequestRepository$Cancelled(
        r.requestedBy, r.decidedBy, l.unitPrice * l.quantity)
      from CancelRequest r join OrderLine l on l.id = r.lineId
        join SalesOrder o on o.id = r.orderId
      where (o.id = :mainId or o.mainId = :mainId) and r.status = APPROVED
        and r.appliedAt is null and exists (
        select 1 from OrderEvent c where c.orderId = o.id and c.lineId = l.id
          and c.kind = CANCEL_APPROVED and c.id > (
            select min(p.id) from OrderEvent p
            where p.orderId = o.id and p.kind = BILL_PRINTED))
      order by r.decidedAt, r.id\
      """)
  List<Cancelled> cancelledAfterBill(UUID mainId);

  @Query("select r.orderId from CancelRequest r where r.id = :id and r.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  @Query(
      """
      select new vn.omnistock.ordering.internal.CancelRequestRepository$PendingCount(
        r.orderId, count(r))
      from CancelRequest r where r.orderId in :orderIds and r.status = PENDING and r.appliedAt is null
      group by r.orderId\
      """)
  List<PendingCount> pendingCounts(Collection<UUID> orderIds);
}

interface OrderEventRepository extends JpaRepository<OrderEvent, Long> {
  record PersonCount(UUID userId, long count) {}

  @Query(
      """
      select distinct e.actorId from OrderEvent e join SalesOrder o on o.id = e.orderId
      where (o.id = :mainId or o.mainId = :mainId) and e.actorId is not null\
      """)
  List<UUID> peopleOf(UUID mainId);

  /**
   * Số giảm của cả bàn thay đổi bao nhiêu kể từ lần in tạm tính đầu tiên. Khoản bỏ đi tính âm, nên
   * bỏ rồi giảm lại như cũ thì bằng 0.
   */
  @Query(
      """
      select coalesce(sum(cast(e.toValue as Long) - cast(e.fromValue as Long)), 0L)
      from OrderEvent e join SalesOrder o on o.id = e.orderId
      where (o.id = :mainId or o.mainId = :mainId)
        and e.kind in (DISCOUNT_APPROVED, DISCOUNT_REMOVED) and e.id > (
          select min(p.id) from OrderEvent p where p.orderId = o.id and p.kind = BILL_PRINTED)\
      """)
  long reducedAfterBill(UUID mainId);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderEventRepository$PersonCount(
        e.actorId, count(distinct e.orderId))
      from OrderEvent e join SalesOrder o on o.id = e.orderId
      where o.storeId = :storeId and o.businessDate >= :from
        and e.actorId is not null and e.kind in (ROUND_SENT, CANCEL_REQUESTED)
      group by e.actorId\
      """)
  List<PersonCount> ordersHandled(UUID storeId, LocalDate from);

  @Query(
      """
      select new vn.omnistock.ordering.internal.OrderEventRepository$PersonCount(
        r.requestedBy, count(distinct r.orderId))
      from CancelRequest r join SalesOrder o on o.id = r.orderId
      where o.storeId = :storeId and o.businessDate >= :from and r.status = APPROVED
      group by r.requestedBy\
      """)
  List<PersonCount> ordersCancelled(UUID storeId, LocalDate from);
}
