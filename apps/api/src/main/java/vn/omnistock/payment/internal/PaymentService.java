package vn.omnistock.payment.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.internal.Payment.PaymentView;
import vn.omnistock.payment.internal.Refund.Split;
import vn.omnistock.payment.internal.RefundRepository.PaymentTotal;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.StoreDirectory;

/** Thu tiền mặt và xin hoàn. Thứ tự khóa luôn là đơn trước, ca sau. */
@Service
@RequiredArgsConstructor
class PaymentService {
  private final PaymentRepository payments;
  private final RefundRepository refunds;
  private final CashRoundingRepository roundings;
  private final CashShiftRepository shifts;
  private final Orders orders;
  private final StoreDirectory stores;
  private final Customers customers;
  private final ChannelBook channels;
  private final DepositRepository deposits;
  private final CourierRepository couriers;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<PaymentView> payments(CurrentUser user, UUID storeId, UUID orderId) {
    user.require(ShiftService.CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    var found = payments.findAllByOrderIdAndStoreIdOrderByCreatedAtAscIdAsc(orderId, storeId);
    Map<UUID, List<Payment.RefundView>> refunded =
        refunds
            .findAllByPaymentIdInOrderByRequestedAtAscIdAsc(
                found.stream().map(Payment::id).toList())
            .stream()
            .collect(
                Collectors.groupingBy(
                    Refund::paymentId, Collectors.mapping(Refund::view, Collectors.toList())));
    var names =
        customers.names(
            found.stream().map(Payment::customerId).filter(Objects::nonNull).distinct().toList());
    var depositors =
        deposits
            .findAllById(
                found.stream().map(Payment::depositId).filter(Objects::nonNull).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Deposit::id, Deposit::guestName));
    var carriers =
        couriers
            .findAllById(
                found.stream().map(Payment::courierId).filter(Objects::nonNull).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Courier::id, Courier::name));
    return found.stream()
        .map(p ->
            p.view(
                p.depositId() != null
                    ? depositors.get(p.depositId())
                    : p.customerId() == null ? null : names.get(p.customerId()),
                p.courierId() == null ? null : carriers.get(p.courierId()),
                refunded.getOrDefault(p.id(), List.of())))
        .toList();
  }

  /**
   * @param amount số bill được trừ
   * @param roundedOff phần lẻ đang hiện là bớt cho khách
   * @param tendered tiền khách đưa
   */
  record Cash(long amount, long roundedOff, long tendered) {}

  @Transactional
  public PaymentView payCash(CurrentUser user, UUID storeId, UUID orderId, UUID id, Cash cash) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.SHIFT);
    stores.requireAccess(user, storeId);
    long amount = cash.amount();
    if (cash.tendered() < amount - cash.roundedOff()) {
      throw BusinessException.invalid("NOT_ENOUGH_CASH", "Khách đưa chưa đủ số tiền thu");
    }
    var account = orders.lockAccount(storeId, orderId);
    var existing = payments.findById(id);
    if (existing.isPresent()) {
      var p = existing.get();
      if (p.orderId().equals(orderId)
          && p.amount() == amount
          && p.roundedOff() == cash.roundedOff()
          && p.tendered() == cash.tendered()) {
        return p.view(null, null, List.of());
      }
      throw BusinessException.conflict("PAYMENT_REUSED", "Lần thu này đã ghi với số tiền khác");
    }
    requirePayable(account, amount);
    // Không gửi số bớt là bản web cũ: thu đúng số lẻ như trước.
    long off = amount == account.due() ? CashRounding.off(roundings.unit(storeId), amount) : 0;
    if (cash.roundedOff() != 0 && cash.roundedOff() != off) {
      throw BusinessException.conflict(
          "ROUNDING_CHANGED", "Bill hoặc mức làm tròn vừa đổi. Đóng hộp này rồi thu lại");
    }
    var shift = lockMyShift(user, storeId);
    var payment =
        payments.saveAndFlush(
            new Payment(
                id, shift, orderId, amount, cash.roundedOff(), cash.tendered(), user.userId()));
    orders.recordPayment(user, orderId, amount);
    return payment.view(null, null, List.of());
  }

  /** Bill thành trả đủ, tiền nằm ở sổ nợ của khách chứ không ở két. */
  @Transactional
  public void payOnCredit(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, UUID customerId, long amount) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.CREDIT);
    stores.requireAccess(user, storeId);
    var account = orders.lockAccount(storeId, orderId);
    var existing = payments.findById(id);
    if (existing.isPresent()) {
      var p = existing.get();
      if (p.orderId().equals(orderId)
          && p.amount() == amount
          && Objects.equals(p.customerId(), customerId)) {
        return;
      }
      throw BusinessException.conflict("PAYMENT_REUSED", "Lần ghi này đã có với nội dung khác");
    }
    if (account.channel().marketplace()) {
      throw BusinessException.conflict(
          "MARKETPLACE_NO_CREDIT", "Đơn trên sàn thì sàn thu hộ, không ghi nợ cho khách");
    }
    requirePayable(account, amount);
    boolean owedByOther =
        payments.findAllByOrderIdAndStoreIdOrderByCreatedAtAscIdAsc(orderId, storeId).stream()
            .anyMatch(p -> p.customerId() != null && !p.customerId().equals(customerId));
    if (owedByOther) {
      throw BusinessException.conflict("OTHER_DEBTOR", "Bill này đã ghi nợ cho khách khác");
    }
    var shift = lockMyShift(user, storeId);
    customers.charge(user, storeId, customerId, id, orderId, amount);
    payments.saveAndFlush(Payment.onCredit(id, shift, orderId, amount, customerId, user.userId()));
    orders.recordPayment(user, orderId, amount);
  }

  /** Bill thành trả đủ, tiền đang ở sàn chứ không ở két. */
  @Transactional
  public void payByChannel(CurrentUser user, UUID storeId, UUID orderId, UUID id, long amount) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.SHIFT);
    stores.requireAccess(user, storeId);
    var account = orders.lockAccount(storeId, orderId);
    var existing = payments.findById(id);
    if (existing.isPresent()) {
      var p = existing.get();
      if (p.orderId().equals(orderId)
          && p.amount() == amount
          && p.method() == Payment.Method.CHANNEL) {
        return;
      }
      throw BusinessException.conflict("PAYMENT_REUSED", "Lần ghi này đã có với nội dung khác");
    }
    if (!account.channel().marketplace()) {
      throw BusinessException.conflict("NOT_MARKETPLACE", "Chỉ đơn trên sàn mới do sàn thu hộ");
    }
    requirePayable(account, amount);
    var shift = lockMyShift(user, storeId);
    var payment =
        payments.saveAndFlush(
            Payment.byChannel(id, shift, orderId, amount, account.channel(), user.userId()));
    channels.charge(payment);
    orders.recordPayment(user, orderId, amount);
  }

  static void requirePayable(Orders.Account account, long amount) {
    if (!account.open()) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã đóng");
    }
    if (account.awaitingReturn()) {
      throw BusinessException.conflict("RETURN_PENDING", "Hàng trả của đơn này đang chờ duyệt");
    }
    if (amount > account.due()) {
      throw BusinessException.conflict(
          "OVERPAID", account.due() <= 0 ? "Đơn đã thu đủ" : "Số thu lớn hơn số còn thiếu");
    }
  }

  @Transactional
  public void requestRefund(
      CurrentUser user, UUID storeId, UUID paymentId, UUID id, long amount, String reason) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.RETURN);
    stores.requireAccess(user, storeId);
    var payment =
        payments.findByIdAndStoreId(paymentId, storeId).orElseThrow(BusinessException::notFound);
    orders.lockAccount(storeId, payment.orderId());
    var existing = refunds.findById(id);
    if (existing.isPresent()) {
      var r = existing.get();
      if (r.paymentId().equals(paymentId) && r.amount() == amount && r.reason().equals(reason)) {
        return;
      }
      throw BusinessException.conflict("REFUND_REUSED", "Yêu cầu này đã gửi với nội dung khác");
    }
    var left = left(payment.storeId(), payment.orderId()).get(paymentId);
    if (left == null || amount > left.amount()) {
      throw BusinessException.conflict("REFUND_TOO_LARGE", "Số hoàn lớn hơn số đã thu");
    }
    var shift = lockMyShift(user, storeId);
    long debt = payment.customerId() == null ? 0 : customers.debt(payment.customerId());
    refunds.saveAndFlush(
        new Refund(
            id, payment, shift, amount, left.split(payment, amount, debt), reason, user.userId()));
  }

  /** Lần hoàn vừa được duyệt có phần trừ nợ thì ghi vào sổ của khách, của sàn hoặc đơn vị giao. */
  void returnToDebt(CurrentUser user, Refund refund) {
    if (refund.toDebt() > 0) {
      var payment = payments.findById(refund.paymentId()).orElseThrow(BusinessException::notFound);
      if (payment.method().heldByOthers()) {
        channels.returned(payment, refund.id(), refund.toDebt(), user.userId());
        return;
      }
      customers.returned(
          user,
          refund.storeId(),
          Objects.requireNonNull(payment.customerId()),
          refund.id(),
          refund.orderId(),
          refund.toDebt());
    }
  }

  /** Phần còn hoàn được của một lần thu, đã trừ các khoản đang chờ duyệt. */
  record Left(long amount, long roundedOff) {
    /** Hoàn quá tiền mặt đã nhận thì phần quá là số đã bớt, không trả lại khách. */
    long offFor(long part) {
      return Math.max(0, part - (amount - roundedOff));
    }

    /**
     * Khoản ghi nợ thì trừ nợ trước; khách đã trả bớt nợ thì phần còn lại ra tiền mặt. Bên khác thu
     * hộ thì không đụng két.
     */
    Split split(Payment payment, long part, long debt) {
      return switch (payment.method()) {
        case CASH -> new Split(offFor(part), 0);
        case CREDIT -> new Split(0, Math.min(part, debt));
        case CHANNEL, COURIER -> new Split(0, part);
        // Cọc đã trừ rồi thì trả khách bằng tiền mặt, không ghi lại vào khoản cọc.
        case DEPOSIT -> new Split(0, 0);
      };
    }
  }

  Map<UUID, Left> left(UUID storeId, UUID orderId) {
    var taken =
        refunds.notRejectedByPayment(orderId).stream()
            .collect(Collectors.toMap(PaymentTotal::paymentId, Function.identity()));
    return payments.findAllByOrderIdAndStoreIdOrderByCreatedAtAscIdAsc(orderId, storeId).stream()
        .collect(
            Collectors.toMap(
                Payment::id,
                p -> {
                  var t = taken.get(p.id());
                  return t == null
                      ? new Left(p.amount(), p.roundedOff())
                      : new Left(p.amount() - t.total(), p.roundedOff() - t.roundedOff());
                }));
  }

  CashShift lockMyShift(CurrentUser user, UUID storeId) {
    return shifts
        .lockMine(storeId, user.userId())
        .orElseThrow(() -> BusinessException.conflict("NO_OPEN_SHIFT", "Bạn chưa mở ca"));
  }
}
