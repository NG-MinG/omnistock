package vn.omnistock.payment.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.dining.Bookings;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.DepositUsedElsewhere;
import vn.omnistock.payment.internal.DepositEntry.DepositStep;
import vn.omnistock.payment.internal.DepositEntryRepository.Held;
import vn.omnistock.payment.internal.DepositViews.DepositLine;
import vn.omnistock.payment.internal.DepositViews.DepositView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Tiền cọc của khách. Quy tắc, quyền: docs/specs/PAY-7-tien-coc. Khóa đơn trước, rồi khoản cọc, rồi
 * ca.
 */
@Service
@RequiredArgsConstructor
class DepositService {
  private static final int FORGET_AT_ONCE = 50;
  private static final int SHOWN = 300;

  private final DepositRepository deposits;
  private final DepositEntryRepository entries;
  private final CashMovementRepository movements;
  private final PaymentRepository payments;
  private final PaymentService cash;
  private final Orders orders;
  private final Bookings bookings;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final ApplicationEventPublisher events;
  private final Settings settings;

  /** Khoản còn giữ trước, rồi tới khoản vừa xong. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<DepositView> list(CurrentUser user, UUID storeId) {
    user.require(ShiftService.CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    return views(
        deposits.findCurrent(storeId, Instant.now().minus(kept(storeId)), Limit.of(SHOWN)));
  }

  /** Cho phục vụ biết lần đặt nào có cọc, không có số tiền. */
  @Transactional(readOnly = true)
  public List<UUID> bookingsWithDeposit(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER);
    stores.requireAccess(user, storeId);
    return deposits.findBookingsHeld(storeId);
  }

  @Transactional
  public DepositView take(CurrentUser user, UUID storeId, UUID id, Deposit.Content content) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.DEPOSIT);
    stores.requireAccess(user, storeId);
    var existing = deposits.findById(id);
    if (existing.isPresent()) {
      var deposit = existing.get();
      if (deposit.storeId().equals(storeId) && deposit.content().equals(content)) {
        return view(deposit);
      }
      throw BusinessException.conflict("DEPOSIT_REUSED", "Khoản cọc này đã ghi với nội dung khác");
    }
    if (content.bookingId() != null && !bookings.exists(storeId, content.bookingId())) {
      throw BusinessException.notFound();
    }
    var now = Instant.now();
    deposits
        .findToForget(
            storeId, now.minus(kept(storeId)), Deposit.FORGOTTEN, Limit.of(FORGET_AT_ONCE))
        .forEach(Deposit::forgetGuest);
    var shift = cash.lockMyShift(user, storeId);
    var deposit = deposits.saveAndFlush(new Deposit(id, storeId, content, user.userId()));
    var movement =
        movements.saveAndFlush(
            CashMovement.depositTaken(id, shift, content.amount(), id, user.userId()));
    entries.saveAndFlush(
        new DepositEntry(
            deposit, DepositStep.TAKEN, content.amount(), movement.id(), user.userId()));
    record(user, "DEPOSIT_TAKEN", deposit, content.amount());
    return view(deposit);
  }

  /** Bill thành trả bớt bằng cọc: doanh thu giữ nguyên, két không nhận thêm. */
  @Transactional
  public DepositView use(
      CurrentUser user, UUID storeId, UUID id, UUID paymentId, UUID orderId, long amount) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.DEPOSIT);
    stores.requireAccess(user, storeId);
    var account = orders.lockAccount(storeId, orderId);
    var deposit = lock(storeId, id);
    var existing = payments.findById(paymentId);
    if (existing.isPresent()) {
      var p = existing.get();
      if (p.orderId().equals(orderId) && p.amount() == amount && id.equals(p.depositId())) {
        return view(deposit);
      }
      throw BusinessException.conflict("PAYMENT_REUSED", "Lần thu này đã ghi với nội dung khác");
    }
    if (account.channel().marketplace()) {
      throw BusinessException.conflict(
          "MARKETPLACE_NO_DEPOSIT", "Đơn trên sàn thì sàn thu hộ, không trừ cọc");
    }
    PaymentService.requirePayable(account, amount);
    requireLeft(id, amount);
    var shift = cash.lockMyShift(user, storeId);
    var payment =
        payments.saveAndFlush(
            Payment.fromDeposit(paymentId, shift, orderId, amount, id, user.userId()));
    entries.saveAndFlush(DepositEntry.used(deposit, payment));
    orders.recordPayment(user, orderId, amount);
    record(user, "DEPOSIT_USED", deposit, amount);
    reportElsewhere(user, deposit, orderId);
    return view(deposit);
  }

  /** Cọc không gắn lần đặt bàn thì không biết của lượt khách nào. */
  private void reportElsewhere(CurrentUser user, Deposit deposit, UUID orderId) {
    var bookingId = deposit.bookingId();
    if (bookingId == null || user.role() == Role.OWNER) {
      return;
    }
    Map<UUID, Long> used =
        entries.findAllByDepositIdInOrderByIdAsc(List.of(deposit.id())).stream()
            .filter(e -> e.kind() == DepositStep.USED)
            .collect(
                Collectors.groupingBy(
                    e -> Objects.requireNonNull(e.orderId()),
                    Collectors.summingLong(e -> -e.amount())));
    var elsewhere = bookings.ordersOfOthers(deposit.storeId(), bookingId, used.keySet());
    if (elsewhere.contains(orderId)) {
      long total = elsewhere.stream().mapToLong(id -> used.getOrDefault(id, 0L)).sum();
      events.publishEvent(
          new DepositUsedElsewhere(deposit.storeId(), orderId, total, user.userId()));
    }
  }

  /** Tiền ra khỏi két ngay, người khác duyệt sau như mọi khoản chi. */
  @Transactional
  public DepositView giveBack(
      CurrentUser user, UUID storeId, UUID id, UUID movementId, long amount, String reason) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.DEPOSIT);
    stores.requireAccess(user, storeId);
    var deposit = lock(storeId, id);
    var existing = movements.findById(movementId);
    if (existing.isPresent()) {
      var m = existing.get();
      if (id.equals(m.depositId())
          && m.kind() == CashMovement.Kind.DEPOSIT_OUT
          && m.amount() == amount
          && m.reason().equals(reason)) {
        return view(deposit);
      }
      throw BusinessException.conflict("MOVEMENT_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    requireLeft(id, amount);
    var shift = cash.lockMyShift(user, storeId);
    movements.saveAndFlush(
        CashMovement.depositReturned(movementId, shift, amount, reason, id, user.userId()));
    entries.saveAndFlush(
        new DepositEntry(deposit, DepositStep.RETURNED, -amount, movementId, user.userId()));
    record(user, "DEPOSIT_RETURN_ASKED", deposit, amount);
    return view(deposit);
  }

  /** Khách bỏ. Tiền vốn đã ở két nên không có gì vào ra. */
  @Transactional
  public DepositView keep(CurrentUser user, UUID storeId, UUID id, long amount, String reason) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DEPOSIT_KEEP);
    stores.requireAccess(user, storeId);
    var deposit = lock(storeId, id);
    long left = entries.left(id);
    if (left == 0 && entries.existsByDepositIdAndKind(id, DepositStep.KEPT)) {
      return view(deposit);
    }
    if (amount != left) {
      throw BusinessException.conflict("DEPOSIT_CHANGED", "Số cọc còn lại vừa đổi, hãy xem lại");
    }
    entries.saveAndFlush(DepositEntry.kept(deposit, amount, reason, user.userId()));
    audit.record(
        user.userId(),
        "DEPOSIT_KEPT",
        Map.of("depositId", id, "storeId", storeId, "amount", amount, "reason", reason));
    return view(deposit);
  }

  /** Gọi trước khi khóa ca, để giữ đúng thứ tự khóa. */
  void lockBefore(UUID storeId, UUID movementId) {
    movements.findDepositId(movementId, storeId).ifPresent(id -> lock(storeId, id));
  }

  /** Không duyệt trả thì khoản cọc trở lại như cũ. */
  void restore(CurrentUser user, CashMovement rejected) {
    var deposit =
        deposits
            .findById(Objects.requireNonNull(rejected.depositId()))
            .orElseThrow(BusinessException::notFound);
    entries.saveAndFlush(
        new DepositEntry(
            deposit, DepositStep.RESTORED, rejected.amount(), rejected.id(), user.userId()));
  }

  private Deposit lock(UUID storeId, UUID id) {
    return deposits.lock(id, storeId).orElseThrow(BusinessException::notFound);
  }

  private void requireLeft(UUID id, long amount) {
    if (amount > entries.left(id)) {
      throw BusinessException.conflict("DEPOSIT_TOO_SMALL", "Khoản cọc không còn đủ số này");
    }
  }

  /** Không ghi tên, số điện thoại khách. */
  private void record(CurrentUser user, String action, Deposit deposit, long amount) {
    audit.record(
        user.userId(),
        action,
        Map.of("depositId", deposit.id(), "storeId", deposit.storeId(), "amount", amount));
  }

  private DepositView view(Deposit deposit) {
    return views(List.of(deposit)).getFirst();
  }

  private List<DepositView> views(Collection<Deposit> found) {
    var ids = found.stream().map(Deposit::id).toList();
    var all = entries.findAllByDepositIdInOrderByIdAsc(ids);
    var byDeposit = all.stream().collect(Collectors.groupingBy(DepositEntry::depositId));
    var waiting =
        movements.waitingReturns(ids).stream()
            .collect(Collectors.toMap(Held::depositId, Held::amount));
    var labels =
        orders.labels(
            all.stream().flatMap(e -> Stream.ofNullable(e.orderId())).distinct().toList());
    var names =
        staff.displayNames(
            Stream.concat(
                    found.stream().map(Deposit::createdBy), all.stream().map(DepositEntry::actorId))
                .distinct()
                .toList());
    return found.stream()
        .map(d -> {
          var own = byDeposit.getOrDefault(d.id(), List.of());
          return new DepositView(
              d.id(),
              d.guestName(),
              d.phone(),
              d.note(),
              d.bookingId(),
              d.amount(),
              own.stream().mapToLong(DepositEntry::amount).sum(),
              waiting.getOrDefault(d.id(), 0L),
              names.getOrDefault(d.createdBy(), ""),
              d.createdAt(),
              own.stream()
                  .map(e ->
                      new DepositLine(
                          e.kind(),
                          Math.abs(e.amount()),
                          e.orderId() == null ? null : labels.get(e.orderId()),
                          e.note(),
                          names.getOrDefault(e.actorId(), ""),
                          e.at()))
                  .toList());
        })
        .toList();
  }

  private Duration kept(UUID storeId) {
    return settings.at(storeId).time(Setting.GUEST_DETAILS_KEPT);
  }
}
