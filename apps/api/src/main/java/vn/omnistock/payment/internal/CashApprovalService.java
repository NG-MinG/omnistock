package vn.omnistock.payment.internal;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.OrderReturns;
import vn.omnistock.ordering.OrderReturns.Return;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Period;
import vn.omnistock.payment.RefundedWithoutGoods;
import vn.omnistock.payment.internal.CashApproval.CashApprovalKind;
import vn.omnistock.payment.internal.PaymentRepository.Carrier;
import vn.omnistock.payment.internal.Refund.Split;
import vn.omnistock.stock.Suppliers;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Việc của quản lý: duyệt tiền ra vào và xem một ngày. */
@Service
@RequiredArgsConstructor
class CashApprovalService {
  static final Split NOTHING = new Split(0, 0);

  private final CashShiftRepository shifts;
  private final CashMovementRepository movements;
  private final PaymentRepository payments;
  private final RefundRepository refunds;
  private final ShiftReader reader;
  private final Orders orders;
  private final OrderReturns returns;
  private final Suppliers suppliers;
  private final DepositRepository deposits;
  private final DepositService depositBook;
  private final PaymentService cash;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<CashApproval> pending(CurrentUser user, UUID storeId) {
    requireManager(user, storeId, Right.MONEY_DECIDE);
    var pendingRefunds =
        refunds.findAllByStoreIdAndStatusAndReturnIdIsNullOrderByRequestedAtAscIdAsc(
            storeId, ApprovalStatus.PENDING);
    var pendingMovements =
        movements.findAllByStoreIdAndStatusOrderByCreatedAtAscIdAsc(
            storeId, ApprovalStatus.PENDING);
    var pendingReturns = returns.pending(storeId);
    var off = notInCash(pendingReturns);
    var labels = orders.labels(pendingRefunds.stream().map(Refund::orderId).distinct().toList());
    var orderIds =
        Stream.concat(
                pendingRefunds.stream().map(Refund::orderId),
                pendingReturns.stream().map(Return::orderId))
            .distinct()
            .toList();
    var channels = orders.channels(orderIds);
    var couriers =
        payments.carriers(orderIds).stream()
            .collect(Collectors.toMap(Carrier::orderId, Carrier::name));
    var names =
        staff.displayNames(
            Stream.of(
                    pendingRefunds.stream().map(Refund::requestedBy),
                    pendingReturns.stream().map(Return::requestedBy),
                    pendingMovements.stream().map(CashMovement::createdBy))
                .flatMap(Function.identity())
                .toList());
    var supplierNames =
        suppliers.names(
            pendingMovements.stream()
                .flatMap(m -> Stream.ofNullable(m.supplierId()))
                .distinct()
                .toList());
    var depositors =
        deposits
            .findAllById(
                pendingMovements.stream()
                    .flatMap(m -> Stream.ofNullable(m.depositId()))
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(Deposit::id, Deposit::guestName));
    boolean ownToo = staff.runsShopAlone(user);
    return Stream.of(
            pendingRefunds.stream()
                .map(r ->
                    new CashApproval(
                        r.id(),
                        CashApprovalKind.REFUND,
                        labels.get(r.orderId()),
                        r.cash(),
                        r.reason(),
                        null,
                        null,
                        names.getOrDefault(r.requestedBy(), ""),
                        r.requestedAt(),
                        ownToo || !r.requestedBy().equals(user.userId()),
                        r.toDebt(),
                        channels.get(r.orderId()),
                        couriers.get(r.orderId()),
                        null)),
            pendingReturns.stream()
                .map(r ->
                    new CashApproval(
                        r.id(),
                        CashApprovalKind.RETURN,
                        r.orderLabel(),
                        r.amount(),
                        "Trả hàng",
                        null,
                        null,
                        names.getOrDefault(r.requestedBy(), ""),
                        r.requestedAt(),
                        ownToo || !r.requestedBy().equals(user.userId()),
                        off.getOrDefault(r.id(), NOTHING).toDebt(),
                        channels.get(r.orderId()),
                        couriers.get(r.orderId()),
                        ReturnView.of(
                            r,
                            names,
                            null,
                            off.getOrDefault(r.id(), NOTHING),
                            ownToo || !r.requestedBy().equals(user.userId())))),
            pendingMovements.stream()
                .map(m ->
                    new CashApproval(
                        m.id(),
                        CashApprovalKind.valueOf(m.kind().name()),
                        null,
                        m.amount(),
                        m.reason(),
                        m.supplierId() == null ? null : supplierNames.get(m.supplierId()),
                        m.depositId() == null ? null : depositors.get(m.depositId()),
                        names.getOrDefault(m.createdBy(), ""),
                        m.createdAt(),
                        ownToo || !m.createdBy().equals(user.userId()),
                        0,
                        null,
                        null,
                        null)))
        .flatMap(Function.identity())
        .sorted(Comparator.comparing(CashApproval::requestedAt))
        .toList();
  }

  @Transactional
  public void decideRefund(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    requireManager(user, storeId, Right.MONEY_DECIDE);
    orders.lockAccount(
        storeId, refunds.findOrderId(id, storeId).orElseThrow(BusinessException::notFound));
    var refund = refunds.findById(id).orElseThrow(BusinessException::notFound);
    if (alreadyDecided(user, refund.status(), refund.requestedBy(), approve)) {
      return;
    }
    if (approve) {
      var shift = shifts.lock(refund.shiftId(), storeId).orElseThrow(BusinessException::notFound);
      if (!shift.open()) {
        throw BusinessException.conflict(
            "SHIFT_CLOSED", "Ca của người xin đã đóng, hãy từ chối rồi xin lại ở ca mới");
      }
    }
    refund.decide(ApprovalStatus.of(approve), user.userId());
    if (approve) {
      cash.returnToDebt(user, refund);
    }
    long withoutGoods =
        approve ? orders.recordRefund(user, refund.orderId(), id, refund.amount()) : 0;
    audit.record(
        user.userId(),
        approve ? "REFUND_APPROVED" : "REFUND_REJECTED",
        Map.of(
            "refundId", id,
            "orderId", refund.orderId(),
            "amount", refund.amount(),
            "reason", refund.reason(),
            "requestedBy", refund.requestedBy()));
    reportMissingGoods(storeId, refund.orderId(), withoutGoods, refund.requestedBy(), user);
  }

  @Transactional
  public void decideMovement(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    requireManager(user, storeId, Right.MONEY_DECIDE);
    depositBook.lockBefore(storeId, id);
    var _ =
        movements
            .findShiftId(id, storeId)
            .flatMap(shiftId -> shifts.lock(shiftId, storeId))
            .orElseThrow(BusinessException::notFound);
    var movement = movements.findById(id).orElseThrow(BusinessException::notFound);
    if (alreadyDecided(user, movement.status(), movement.createdBy(), approve)) {
      return;
    }
    movement.decide(ApprovalStatus.of(approve), user.userId());
    if (!approve && movement.depositId() != null) {
      depositBook.restore(user, movement);
    }
    if (approve && movement.supplierId() != null) {
      suppliers.paidFromDrawer(
          storeId, movement.supplierId(), id, movement.amount(), movement.createdBy());
    }
    audit.record(
        user.userId(),
        approve ? "CASH_MOVEMENT_APPROVED" : "CASH_MOVEMENT_REJECTED",
        Map.of(
            "movementId", id,
            "kind", movement.kind(),
            "amount", movement.amount(),
            "reason", movement.reason(),
            "requestedBy", movement.createdBy()));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public DayView day(CurrentUser user, UUID storeId, LocalDate date) {
    requireManager(user, storeId, Right.DAY);
    var sales = orders.salesOn(storeId, date);
    long waiting =
        refunds.countByStoreIdAndStatusAndReturnIdIsNull(storeId, ApprovalStatus.PENDING)
            + returns.countPending(storeId)
            + movements.countByStoreIdAndStatus(storeId, ApprovalStatus.PENDING);
    return new DayView(
        date,
        new DayView.SalesView(
            sales.completedOrders(),
            sales.openOrders(),
            sales.sales(),
            sales.discounted(),
            sales.serviceFees(),
            sales.surcharges(),
            sales.timeCharges(),
            sales.refunded(),
            sales.cancelledItems(),
            sales.cancelledAmount(),
            sales.wastedAmount(),
            sales.refusedCancels(),
            sales.hours().stream()
                .map(h -> new DayView.HourView(h.hour(), h.orders(), h.sales()))
                .toList()),
        waiting,
        reader.views(shifts.findForDay(storeId, date)));
  }

  /** Chỉ ca đã đóng: người giữ ca còn chưa đếm thì chưa ai được thấy số của ca đó. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<ShiftView> closedShifts(CurrentUser user, UUID storeId, Period period) {
    requireManager(user, storeId, Right.DAY);
    return reader.views(shifts.findClosed(storeId, period.from(), period.to()));
  }

  /** Gọi sau khi đã ghi nhật ký. */
  void reportMissingGoods(
      UUID storeId, UUID orderId, long withoutGoods, UUID requestedBy, CurrentUser user) {
    if (withoutGoods > 0) {
      publisher.publishEvent(
          new RefundedWithoutGoods(
              storeId,
              orderId,
              withoutGoods,
              Stream.of(requestedBy, user.userId()).distinct().toList()));
    }
  }

  /** Phần lẻ đã bớt và phần trừ nợ, nằm trong tiền hoàn của từng phiếu trả hàng. */
  Map<UUID, Split> notInCash(List<Return> found) {
    return refunds.findAllByReturnIdIn(found.stream().map(Return::id).toList()).stream()
        .collect(
            Collectors.groupingBy(
                r -> Objects.requireNonNull(r.returnId()),
                Collectors.teeing(
                    Collectors.summingLong(Refund::roundedOff),
                    Collectors.summingLong(Refund::toDebt),
                    Split::new)));
  }

  boolean alreadyDecided(
      CurrentUser user, ApprovalStatus status, UUID requestedBy, boolean approve) {
    if (status == ApprovalStatus.of(approve)) {
      return true;
    }
    if (status != ApprovalStatus.PENDING) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Yêu cầu này đã có người quyết định");
    }
    staff.requireNotOwnRequest(user, requestedBy);
    return false;
  }

  void requireManager(CurrentUser user, UUID storeId, Right right) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(right);
    stores.requireAccess(user, storeId);
  }
}
