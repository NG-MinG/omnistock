package vn.omnistock.payment.internal;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.customer.Customers;
import vn.omnistock.payment.internal.PaymentRepository.ShiftTotal;
import vn.omnistock.payment.internal.ShiftView.CashCount;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.StaffDirectory;

/** Cộng tiền của ca và dựng bản xem. Nơi gọi mở transaction. */
@Component
@RequiredArgsConstructor
class ShiftReader {
  private final CashDrawerRepository drawers;
  private final CashMovementRepository movements;
  private final PaymentRepository payments;
  private final RefundRepository refunds;
  private final StaffDirectory staff;
  private final Customers customers;
  private final DepositRepository deposits;

  /** Tiền vào ra của một ca, chưa gồm đầu ca. */
  record Flow(
      long sales,
      long payIns,
      long payOuts,
      long refunds,
      long safeDrops,
      long roundedOff,
      long onCredit,
      long byChannel,
      long debtPaid,
      long depositsIn,
      long depositsOut,
      long byDeposit) {
    long expected(long openingCash) {
      return openingCash
          + sales
          + debtPaid
          + depositsIn
          - depositsOut
          + payIns
          - payOuts
          - refunds
          - safeDrops;
    }
  }

  Flow flow(CashShift shift) {
    var id = List.of(shift.id());
    return flow(
        shift,
        totals(payments.totals(id)),
        totals(refunds.totals(id)),
        movements.findAllByShiftIdInOrderByCreatedAtAscIdAsc(id));
  }

  List<ShiftView> views(Collection<CashShift> shifts) {
    var ids = shifts.stream().map(CashShift::id).toList();
    var names = staff.displayNames(shifts.stream().map(CashShift::cashierId).toList());
    var drawerNames =
        drawers.findAllById(shifts.stream().map(CashShift::drawerId).distinct().toList()).stream()
            .collect(Collectors.toMap(CashDrawer::id, CashDrawer::name));
    var sales = totals(payments.totals(ids));
    var refunded = totals(refunds.totals(ids));
    var all = movements.findAllByShiftIdInOrderByCreatedAtAscIdAsc(ids);
    var moved = all.stream().collect(Collectors.groupingBy(CashMovement::shiftId));
    var debtors =
        customers.names(
            all.stream().flatMap(m -> Stream.ofNullable(m.customerId())).distinct().toList());
    var depositors =
        deposits
            .findAllById(
                all.stream().flatMap(m -> Stream.ofNullable(m.depositId())).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Deposit::id, Deposit::guestName));
    return shifts.stream()
        .map(s -> {
          var own = moved.getOrDefault(s.id(), List.of());
          return new ShiftView(
              s.id(),
              drawerNames.getOrDefault(s.drawerId(), ""),
              names.getOrDefault(s.cashierId(), ""),
              s.businessDate(),
              s.openingCash(),
              s.openedAt(),
              s.closedAt(),
              s.closeNote(),
              result(s, flow(s, sales, refunded, own)),
              own.stream()
                  .map(m ->
                      m.view(
                          m.depositId() != null
                              ? depositors.get(m.depositId())
                              : m.customerId() == null ? null : debtors.get(m.customerId())))
                  .toList());
        })
        .toList();
  }

  ShiftView view(CashShift shift) {
    return views(List.of(shift)).getFirst();
  }

  private static @Nullable CashCount result(CashShift shift, Flow flow) {
    var counted = shift.countedCash();
    var expected = shift.expectedCash();
    if (counted == null || expected == null) {
      return null;
    }
    return new CashCount(
        flow.sales(),
        flow.payIns(),
        flow.payOuts(),
        flow.refunds(),
        flow.safeDrops(),
        expected,
        counted,
        counted - expected,
        flow.roundedOff(),
        flow.onCredit(),
        flow.byChannel(),
        flow.debtPaid(),
        flow.depositsIn(),
        flow.depositsOut(),
        flow.byDeposit());
  }

  private static Flow flow(
      CashShift shift,
      Map<UUID, ShiftTotal> sales,
      Map<UUID, ShiftTotal> refunded,
      List<CashMovement> all) {
    var none = new ShiftTotal(shift.id(), 0, 0, 0, 0, 0);
    var in = sales.getOrDefault(shift.id(), none);
    var out = refunded.getOrDefault(shift.id(), none);
    var moved = all.stream().filter(m -> counts(m, shift)).toList();
    return new Flow(
        in.total(),
        sum(moved, CashMovement.Kind.PAY_IN),
        sum(moved, CashMovement.Kind.PAY_OUT),
        out.total(),
        sum(moved, CashMovement.Kind.SAFE_DROP),
        in.roundedOff() - out.roundedOff(),
        in.onCredit(),
        in.byChannel(),
        sum(moved, CashMovement.Kind.DEBT_PAID),
        sum(moved, CashMovement.Kind.DEPOSIT_IN),
        sum(moved, CashMovement.Kind.DEPOSIT_OUT),
        in.byDeposit());
  }

  /** Đang chờ thì vẫn tính vì tiền đã rời két. Từ chối sau khi đóng ca thì không đổi số của ca. */
  private static boolean counts(CashMovement movement, CashShift shift) {
    var decidedAt = movement.decidedAt();
    var closedAt = shift.closedAt();
    return movement.status() != ApprovalStatus.REJECTED
        || (decidedAt != null && closedAt != null && decidedAt.isAfter(closedAt));
  }

  private static long sum(List<CashMovement> moved, CashMovement.Kind kind) {
    return moved.stream().filter(m -> m.kind() == kind).mapToLong(CashMovement::amount).sum();
  }

  private static Map<UUID, ShiftTotal> totals(List<ShiftTotal> rows) {
    return rows.stream().collect(Collectors.toMap(ShiftTotal::shiftId, Function.identity()));
  }
}
