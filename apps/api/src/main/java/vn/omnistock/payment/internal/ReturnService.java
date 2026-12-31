package vn.omnistock.payment.internal;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.OrderReturns;
import vn.omnistock.ordering.OrderReturns.Request;
import vn.omnistock.ordering.OrderReturns.Return;
import vn.omnistock.ordering.OrderReturns.Ticket;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.internal.PaymentService.Left;
import vn.omnistock.payment.internal.ReturnView.OrderReturnsView;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Đổi, trả hàng: một phiếu lo cả tiền lẫn hàng. Quy tắc và quyền: docs/specs/ORD-6. Thứ tự khóa:
 * đơn gốc, đơn đổi, ca, tồn, nhật ký.
 */
@Service
@RequiredArgsConstructor
class ReturnService {
  private final OrderReturns returns;
  private final Orders orders;
  private final PaymentService cash;
  private final CashApprovalService approvals;
  private final PaymentRepository payments;
  private final RefundRepository refunds;
  private final CashShiftRepository shifts;
  private final Customers customers;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public OrderReturnsView ofOrder(CurrentUser user, UUID storeId, UUID orderId) {
    user.require(ShiftService.CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    orders.requireInStore(storeId, orderId);
    var found = returns.ofOrder(orderId);
    var names =
        staff.displayNames(
            found.stream()
                .flatMap(r ->
                    Stream.concat(Stream.of(r.requestedBy()), Stream.ofNullable(r.decidedBy())))
                .distinct()
                .toList());
    var credited =
        payments.findAllByReturnIdIn(found.stream().map(Return::id).toList()).stream()
            .collect(
                Collectors.groupingBy(
                    p -> Objects.requireNonNull(p.returnId()),
                    Collectors.summingLong(Payment::amount)));
    var off = approvals.notInCash(found);
    boolean decides = user.is(Role.OWNER, Role.MANAGER) && user.has(Right.MONEY_DECIDE);
    boolean ownToo = decides && staff.runsShopAlone(user);
    return new OrderReturnsView(
        cash.left(storeId, orderId).values().stream().mapToLong(Left::amount).sum(),
        returns.needsManager(orderId),
        returns.returnable(orderId),
        found.stream()
            .map(r -> {
              boolean pending = r.status() == ApprovalStatus.PENDING;
              return ReturnView.of(
                  r,
                  names,
                  pending ? null : credited.getOrDefault(r.id(), 0L),
                  off.getOrDefault(r.id(), CashApprovalService.NOTHING),
                  pending && decides && (ownToo || !r.requestedBy().equals(user.userId())));
            })
            .toList());
  }

  /** Ghi phiếu chờ duyệt. Tiền và hàng gốc chưa đổi; hàng khách lấy thay thì giữ ngay. */
  @Transactional
  public void request(CurrentUser user, UUID storeId, UUID orderId, UUID id, Request request) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.RETURN);
    stores.requireAccess(user, storeId);
    orders.lockAccount(storeId, orderId);
    if (returns.ticket(storeId, id).isPresent()) {
      returns.request(user, storeId, orderId, id, request, 0); // chỉ so với lần gửi trước
      return;
    }
    var shift = cash.lockMyShift(user, storeId);
    var left = cash.left(storeId, orderId);
    long available = left.values().stream().mapToLong(Left::amount).sum();
    returns.request(user, storeId, orderId, id, request, available);
    long rest = request.amount();
    // Khách còn nợ thì trừ nợ trước rồi mới trả tiền mặt.
    var paid =
        payments.findAllById(left.keySet()).stream()
            .sorted(Comparator.comparing(p -> p.method() == Payment.Method.CASH))
            .toList();
    if (!request.exchange().isEmpty() && paid.stream().anyMatch(p -> p.method().heldByOthers())) {
      throw BusinessException.conflict(
          "CHANNEL_NO_EXCHANGE",
          "Tiền đang ở bên thu hộ nên không đổi ngay được, hãy trả rồi bán đơn mới");
    }
    long debt = debtorOf(paid).map(customers::debt).orElse(0L);
    for (var payment : paid) {
      var here = Objects.requireNonNull(left.get(payment.id()));
      long part = Math.min(rest, here.amount());
      if (part > 0) {
        var split = here.split(payment, part, debt);
        refunds.save(Refund.forReturn(id, payment, shift, part, split, user.userId()));
        debt -= payment.customerId() == null ? 0 : split.toDebt();
        rest -= part;
      }
    }
    refunds.flush();
  }

  @Transactional
  public void decide(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    approvals.requireManager(user, storeId, Right.MONEY_DECIDE);
    var orderId = returns.orderOf(storeId, id).orElseThrow(BusinessException::notFound);
    orders.lockAccount(storeId, orderId);
    var ticket = returns.ticket(storeId, id).orElseThrow(BusinessException::notFound);
    if (approvals.alreadyDecided(user, ticket.status(), ticket.requestedBy(), approve)) {
      return;
    }
    long withoutGoods = 0;
    if (approve) {
      withoutGoods = approve(user, storeId, id, ticket);
    } else {
      refunds
          .findAllByReturnIdOrderByIdAsc(id)
          .forEach(r -> r.decide(ApprovalStatus.REJECTED, user.userId()));
      returns.reject(user, id);
    }
    audit.record(
        user.userId(),
        approve ? "RETURN_APPROVED" : "RETURN_REJECTED",
        Map.of(
            "returnId",
            id,
            "orderId",
            orderId,
            "amount",
            ticket.amount(),
            "requestedBy",
            ticket.requestedBy()));
    approvals.reportMissingGoods(storeId, orderId, withoutGoods, ticket.requestedBy(), user);
  }

  private long approve(CurrentUser user, UUID storeId, UUID id, Ticket ticket) {
    var exchangeId = ticket.exchangeOrderId();
    long owed = exchangeId == null ? 0 : orders.lockAccount(storeId, exchangeId).due();
    var out = refunds.findAllByReturnIdOrderByIdAsc(id);
    if (out.isEmpty()) {
      return returns.approve(user, id);
    }
    var shift =
        shifts
            .lock(out.getFirst().shiftId(), storeId)
            .filter(CashShift::open)
            .orElseThrow(() ->
                BusinessException.conflict(
                    "SHIFT_CLOSED",
                    "Ca của người lập phiếu đã đóng, hãy từ chối rồi lập lại ở ca mới"));
    for (var refund : out) {
      refund.decide(ApprovalStatus.APPROVED, user.userId());
      cash.returnToDebt(user, refund);
    }
    long withoutGoods = returns.approve(user, id);
    long credit = Math.min(ticket.amount(), owed);
    if (exchangeId != null && credit > 0) {
      // Cấn tiền mặt trước, nên khách còn nợ không cầm tiền mặt về.
      long cashBack = ticket.amount() - out.stream().mapToLong(Refund::toDebt).sum();
      long fromCash = Math.min(cashBack, credit);
      if (fromCash > 0) {
        // Bớt lẻ trừ vào tiền mặt trả khách trước; phần còn dư theo sang đơn đổi, két không lệch.
        long off =
            Math.max(0, out.stream().mapToLong(Refund::roundedOff).sum() - (cashBack - fromCash));
        payments.saveAndFlush(
            Payment.fromReturn(id, shift, exchangeId, fromCash, off, ticket.requestedBy()));
      }
      if (credit > fromCash) {
        moveDebt(user, ticket, out, shift, exchangeId, credit - fromCash);
      }
      orders.recordPayment(user, exchangeId, credit);
    }
    return withoutGoods;
  }

  /** Nợ của đơn gốc vừa được trừ thì ghi lại vào đơn đổi: khách vẫn nợ chừng đó. */
  private void moveDebt(
      CurrentUser user,
      Ticket ticket,
      List<Refund> out,
      CashShift shift,
      UUID exchangeId,
      long amount) {
    var customerId =
        debtorOf(payments.findAllById(out.stream().map(Refund::paymentId).toList())).orElseThrow();
    var payment =
        Payment.debtFromReturn(
            Objects.requireNonNull(out.getFirst().returnId()),
            shift,
            exchangeId,
            amount,
            customerId,
            ticket.requestedBy());
    customers.moved(user, shift.storeId(), customerId, payment.id(), exchangeId, amount);
    payments.saveAndFlush(payment);
  }

  /** Một bill chỉ ghi nợ cho một khách. */
  private static Optional<UUID> debtorOf(List<Payment> paid) {
    return paid.stream().flatMap(p -> Stream.ofNullable(p.customerId())).findFirst();
  }
}
