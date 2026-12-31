package vn.omnistock.payment.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.payment.CashShifts;
import vn.omnistock.payment.ShiftClosed;
import vn.omnistock.payment.internal.CashDrawer.DrawerView;
import vn.omnistock.payment.internal.ShiftView.MyShift;
import vn.omnistock.stock.Suppliers;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StoreDirectory;

/** Ngăn tiền, ca và tiền vào ra ngoài bán hàng. Quy tắc và quyền: docs/specs/PAY-1. */
@Service
@RequiredArgsConstructor
class ShiftService implements CashShifts {
  static final Role[] CASH_HANDLERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final CashDrawerRepository drawers;
  private final CashShiftRepository shifts;
  private final CashMovementRepository movements;
  private final ShiftReader reader;
  private final Suppliers suppliers;
  private final Customers customers;
  private final StoreDirectory stores;
  private final Settings settings;
  private final SetupProgress progress;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Override
  @Transactional(readOnly = true)
  public List<Long> recentDifferences(UUID storeId, UUID cashierId, int count) {
    return shifts.differences(storeId, cashierId, Limit.of(count));
  }

  @Transactional(readOnly = true)
  public List<DrawerView> drawers(CurrentUser user, UUID storeId) {
    user.require(CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    return drawers.findAllByStoreIdOrderByNameAscIdAsc(storeId).stream()
        .map(CashDrawer::view)
        .toList();
  }

  @Transactional
  public DrawerView saveDrawer(CurrentUser user, UUID storeId, UUID id, DrawerView request) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DRAWER);
    stores.requireAccess(user, storeId);
    var existing = drawers.lock(id, storeId);
    @Nullable DrawerView before = existing.map(CashDrawer::view).orElse(null);
    var wanted = request.normalized(id, before == null ? null : before.version());
    if (before != null) {
      if (before.equals(wanted)) {
        return before;
      }
      if (!Objects.equals(before.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa ngăn tiền này, hãy tải lại");
      }
    }
    if (!wanted.active() && shifts.existsByDrawerIdAndClosedAtIsNull(id)) {
      throw BusinessException.conflict("DRAWER_IN_USE", "Ngăn tiền đang có ca mở");
    }
    var drawer = existing.orElseGet(() -> new CashDrawer(id, storeId));
    drawer.apply(wanted);
    var after = drawers.saveAndFlush(drawer).view();
    audit.record(user.userId(), "CASH_DRAWER_SAVED", Map.of("storeId", storeId, "to", after));
    return after;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MyShift mine(CurrentUser user, UUID storeId) {
    user.require(CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    return new MyShift(
        shifts
            .findByStoreIdAndCashierIdAndClosedAtIsNull(storeId, user.userId())
            .map(reader::view)
            .orElse(null));
  }

  @Transactional
  public ShiftView open(CurrentUser user, UUID storeId, UUID id, UUID drawerId, long openingCash) {
    user.require(CASH_HANDLERS);
    user.requireRight(Right.SHIFT);
    stores.requireAccess(user, storeId);
    var drawer =
        drawers
            .lock(drawerId, storeId)
            .filter(CashDrawer::active)
            .orElseThrow(BusinessException::notFound);
    var existing = shifts.findById(id);
    if (existing.isPresent()) {
      var shift = existing.get();
      if (shift.drawerId().equals(drawerId)
          && shift.cashierId().equals(user.userId())
          && shift.openingCash() == openingCash) {
        return reader.view(shift);
      }
      throw BusinessException.conflict("SHIFT_REUSED", "Ca này đã mở với nội dung khác");
    }
    if (shifts.existsByStoreIdAndCashierIdAndClosedAtIsNull(storeId, user.userId())) {
      throw BusinessException.conflict("SHIFT_ALREADY_OPEN", "Bạn đang có một ca chưa đóng");
    }
    if (shifts.existsByDrawerIdAndClosedAtIsNull(drawerId)) {
      throw BusinessException.conflict("DRAWER_IN_USE", "Ngăn tiền này đang có người giữ ca");
    }
    var shift = shifts.saveAndFlush(new CashShift(id, drawer, user.userId(), openingCash));
    progress.reached(SetupProgress.Step.SHIFT_OPENED);
    audit.record(
        user.userId(),
        "SHIFT_OPENED",
        Map.of("shiftId", id, "drawer", drawer.name(), "openingCash", openingCash));
    return reader.view(shift);
  }

  /** Nhận số đếm rồi mới tính và trả số phải có. */
  @Transactional
  public ShiftView close(
      CurrentUser user, UUID storeId, UUID id, long countedCash, @Nullable String note) {
    user.require(CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    var shift = shifts.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (!shift.cashierId().equals(user.userId())) {
      user.require(Role.OWNER, Role.MANAGER);
      user.requireRight(Right.DAY);
    }
    if (!shift.open()) {
      if (Objects.equals(shift.countedCash(), countedCash)) {
        return reader.view(shift);
      }
      throw BusinessException.conflict("SHIFT_CLOSED", "Ca đã đóng, không sửa được số đếm");
    }
    long expected = reader.flow(shift).expected(shift.openingCash());
    shift.close(countedCash, expected, note, user.userId());
    audit.record(
        user.userId(),
        "SHIFT_CLOSED",
        Map.of(
            "shiftId", id,
            "cashier", shift.cashierId(),
            "expected", expected,
            "counted", countedCash,
            "difference", countedCash - expected));
    publisher.publishEvent(new ShiftClosed(storeId, shift.cashierId(), countedCash - expected));
    return reader.view(shift);
  }

  /** Tiền khách trả nợ vào két ngay, không phải doanh thu. */
  @Transactional
  public ShiftView collectDebt(
      CurrentUser user, UUID storeId, UUID shiftId, UUID id, UUID customerId, long amount) {
    user.require(CASH_HANDLERS);
    user.requireRight(Right.DEBT);
    stores.requireAccess(user, storeId);
    var shift = lockOwn(user, storeId, shiftId);
    var existing = movements.findById(id);
    if (existing.isPresent()) {
      var m = existing.get();
      if (m.shiftId().equals(shiftId)
          && m.amount() == amount
          && Objects.equals(m.customerId(), customerId)) {
        return reader.view(shift);
      }
      throw BusinessException.conflict("MOVEMENT_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    if (!shift.open()) {
      throw BusinessException.conflict("SHIFT_CLOSED", "Ca đã đóng");
    }
    customers.paid(user, storeId, customerId, id, amount);
    movements.saveAndFlush(CashMovement.debtPaid(id, shift, amount, customerId, user.userId()));
    return reader.view(shift);
  }

  private CashShift lockOwn(CurrentUser user, UUID storeId, UUID shiftId) {
    return shifts
        .lock(shiftId, storeId)
        .filter(s -> s.cashierId().equals(user.userId()))
        .orElseThrow(BusinessException::notFound);
  }

  @Transactional
  public ShiftView addMovement(
      CurrentUser user,
      UUID storeId,
      UUID shiftId,
      UUID id,
      CashMovement.Kind kind,
      long amount,
      String reason,
      @Nullable UUID supplierId) {
    user.require(CASH_HANDLERS);
    user.requireRight(Right.CASH_MOVE);
    stores.requireAccess(user, storeId);
    var shift = lockOwn(user, storeId, shiftId);
    var existing = movements.findById(id);
    if (existing.isPresent()) {
      var m = existing.get();
      if (m.shiftId().equals(shiftId)
          && m.kind() == kind
          && m.amount() == amount
          && m.reason().equals(reason)
          && Objects.equals(m.supplierId(), supplierId)) {
        return reader.view(shift);
      }
      throw BusinessException.conflict("MOVEMENT_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    if (!shift.open()) {
      throw BusinessException.conflict("SHIFT_CLOSED", "Ca đã đóng");
    }
    if (supplierId != null && !suppliers.isActive(supplierId)) {
      throw BusinessException.notFound();
    }
    var movement = new CashMovement(id, shift, kind, amount, reason, supplierId, user.userId());
    boolean withinLimit =
        kind == CashMovement.Kind.PAY_OUT
            && supplierId == null
            && fitsPettyCash(storeId, shiftId, amount);
    if (withinLimit) {
      movement.allow();
    }
    movements.saveAndFlush(movement);
    if (withinLimit) {
      audit.record(
          user.userId(),
          "CASH_SPENT_WITHIN_LIMIT",
          Map.of("movementId", id, "amount", amount, "reason", reason));
    }
    return reader.view(shift);
  }

  /** Ca đang bị khóa nên hai khoản cùng lúc không lọt qua tổng của ca. */
  private boolean fitsPettyCash(UUID storeId, UUID shiftId, long amount) {
    var rules = settings.at(storeId);
    return amount <= rules.amount(Setting.PETTY_CASH)
        && movements.spentWithoutApproval(shiftId) + amount
            <= rules.amount(Setting.PETTY_CASH_SHIFT);
  }
}
