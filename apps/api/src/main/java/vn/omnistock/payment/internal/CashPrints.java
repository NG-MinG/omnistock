package vn.omnistock.payment.internal;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.PrintSource;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Phiếu thu chi và phiếu đóng ca (docs/specs/PRN-1). */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class CashPrints implements PrintSource {
  private final CashShiftRepository shifts;
  private final CashMovementRepository movements;
  private final CashDrawerRepository drawers;
  private final StoreDirectory stores;

  @Override
  public Set<PrintKind> kinds() {
    return EnumSet.of(PrintKind.CASH_MOVE, PrintKind.SHIFT);
  }

  @Override
  public Printed print(
      CurrentUser user, UUID storeId, PrintKind kind, UUID documentId, @Nullable String part) {
    user.require(ShiftService.CASH_HANDLERS);
    if (kind == PrintKind.CASH_MOVE) {
      user.requireAnyRight(Right.CASH_MOVE, Right.DEBT, Right.DEPOSIT);
    }
    stores.requireAccess(user, storeId);
    if (kind == PrintKind.SHIFT) {
      var shift = own(user, storeId, documentId);
      if (shift.open()) {
        throw BusinessException.conflict("SHIFT_OPEN", "Đếm tiền, đóng ca xong mới in được");
      }
      return new Printed(null, null);
    }
    var movement =
        movements
            .findById(documentId)
            .filter(m -> m.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    user.requireRight(
        switch (movement.kind()) {
          case PAY_IN, PAY_OUT, SAFE_DROP -> Right.CASH_MOVE;
          case DEBT_PAID -> Right.DEBT;
          case DEPOSIT_IN, DEPOSIT_OUT -> Right.DEPOSIT;
        });
    own(user, storeId, movement.shiftId());
    if (movement.status() == ApprovalStatus.REJECTED) {
      throw BusinessException.conflict("MOVEMENT_REJECTED", "Khoản này đã bị từ chối");
    }
    return new Printed(null, null);
  }

  /** Ca của người khác chỉ người xem sổ ngày mới in được. */
  private CashShift own(CurrentUser user, UUID storeId, UUID shiftId) {
    var shift =
        shifts
            .findById(shiftId)
            .filter(s -> s.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    if (!shift.cashierId().equals(user.userId())) {
      user.require(Role.OWNER, Role.MANAGER);
      user.requireRight(Right.DAY);
    }
    return shift;
  }

  @Override
  public Map<UUID, Document> documents(PrintKind kind, Collection<UUID> ids) {
    if (kind == PrintKind.CASH_MOVE) {
      var moved = movements.findAllById(ids);
      var days =
          shifts.findAllById(moved.stream().map(CashMovement::shiftId).distinct().toList()).stream()
              .collect(Collectors.toMap(CashShift::id, CashShift::businessDate));
      return moved.stream()
          .collect(
              Collectors.toMap(
                  CashMovement::id, m -> new Document(m.reason(), days.get(m.shiftId()))));
    }
    var found = shifts.findAllById(ids);
    var names =
        drawers.findAllById(found.stream().map(CashShift::drawerId).distinct().toList()).stream()
            .collect(Collectors.toMap(CashDrawer::id, CashDrawer::name));
    return found.stream()
        .collect(
            Collectors.toMap(
                CashShift::id,
                s -> new Document(names.getOrDefault(s.drawerId(), ""), s.businessDate())));
  }
}
