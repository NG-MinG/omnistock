package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.ordering.Period;
import vn.omnistock.payment.Couriers;
import vn.omnistock.payment.internal.CashDrawer.DrawerView;
import vn.omnistock.payment.internal.Payment.PaymentView;
import vn.omnistock.payment.internal.ShiftView.MyShift;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class PaymentController {
  private static final long MAX_CASH = 100_000_000_000L;

  private final ShiftService shifts;
  private final PaymentService payments;
  private final CashApprovalService approvals;
  private final CourierService couriers;

  record OpenShiftRequest(
      @NotNull UUID drawerId, @NotNull @Min(0) @Max(MAX_CASH) Long openingCash) {}

  record CloseShiftRequest(
      @NotNull @Min(0) @Max(MAX_CASH) Long countedCash, @Size(max = 500) @Nullable String note) {}

  record MovementRequest(
      @NotNull CashMovement.Kind kind,
      @NotNull @Min(1) @Max(MAX_CASH) Long amount,
      @NotBlank @Size(max = 200) String reason,
      @Nullable UUID supplierId) {
    @AssertTrue(message = "chỉ khoản chi mới trả nhà cung cấp")
    boolean isSupplierAllowed() {
      return supplierId == null || kind == CashMovement.Kind.PAY_OUT;
    }

    @AssertTrue(message = "thu nợ, tiền cọc ghi ở chỗ riêng")
    boolean isKindAllowed() {
      return switch (kind) {
        case PAY_IN, PAY_OUT, SAFE_DROP -> true;
        case DEBT_PAID, DEPOSIT_IN, DEPOSIT_OUT -> false;
      };
    }
  }

  /** {@code roundedOff}: phần lẻ màn hình đang báo là bớt; trống là thu đúng số. */
  record CashPaymentRequest(
      @NotNull @Min(1) @Max(MAX_CASH) Long amount,
      @Min(0) @Max(CashRounding.MAX_UNIT) @Nullable Long roundedOff,
      @NotNull @Min(1) @Max(MAX_CASH) Long tendered) {
    PaymentService.Cash cash() {
      return new PaymentService.Cash(amount, roundedOff == null ? 0 : roundedOff, tendered);
    }
  }

  record CreditRequest(@NotNull UUID customerId, @NotNull @Min(1) @Max(MAX_CASH) Long amount) {}

  record ChannelPaymentRequest(@NotNull @Min(1) @Max(MAX_CASH) Long amount) {}

  record CourierPaymentRequest(
      @NotNull UUID courierId,
      @Pattern(regexp = Couriers.CODE) @Nullable String courierCode,
      @NotNull @Min(1) @Max(MAX_CASH) Long amount) {}

  record RefundRequest(
      @NotNull @Min(1) @Max(MAX_CASH) Long amount, @NotBlank @Size(max = 200) String reason) {}

  record CashDecisionRequest(@NotNull Boolean approve) {}

  @GetMapping("/drawers")
  List<DrawerView> listDrawers(CurrentUser user, @PathVariable UUID storeId) {
    return shifts.drawers(user, storeId);
  }

  @PutMapping("/drawers/{id}")
  DrawerView putDrawer(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody DrawerView body) {
    return shifts.saveDrawer(user, storeId, id, body);
  }

  @GetMapping("/shifts")
  List<ShiftView> listClosedShifts(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return approvals.closedShifts(user, storeId, new Period(from, to));
  }

  @GetMapping("/shifts/mine")
  MyShift getMyShift(CurrentUser user, @PathVariable UUID storeId) {
    return shifts.mine(user, storeId);
  }

  @PutMapping("/shifts/{id}")
  ShiftView putShift(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody OpenShiftRequest body) {
    return shifts.open(user, storeId, id, body.drawerId(), body.openingCash());
  }

  @PutMapping("/shifts/{id}/count")
  ShiftView putShiftCount(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody CloseShiftRequest body) {
    var note = body.note() == null || body.note().isBlank() ? null : body.note().strip();
    return shifts.close(user, storeId, id, body.countedCash(), note);
  }

  @PutMapping("/shifts/{shiftId}/movements/{id}")
  ShiftView putMovement(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID shiftId,
      @PathVariable UUID id,
      @Valid @RequestBody MovementRequest body) {
    return shifts.addMovement(
        user,
        storeId,
        shiftId,
        id,
        body.kind(),
        body.amount(),
        body.reason().strip(),
        body.supplierId());
  }

  @GetMapping("/orders/{orderId}/payments")
  List<PaymentView> listPayments(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return payments.payments(user, storeId, orderId);
  }

  @PutMapping("/orders/{orderId}/payments/{id}")
  PaymentView putPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody CashPaymentRequest body) {
    return payments.payCash(user, storeId, orderId, id, body.cash());
  }

  @PutMapping("/orders/{orderId}/credits/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCredit(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody CreditRequest body) {
    payments.payOnCredit(user, storeId, orderId, id, body.customerId(), body.amount());
  }

  @PutMapping("/orders/{orderId}/channel-payments/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putChannelPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody ChannelPaymentRequest body) {
    payments.payByChannel(user, storeId, orderId, id, body.amount());
  }

  @PutMapping("/orders/{orderId}/courier-payments/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCourierPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody CourierPaymentRequest body) {
    couriers.pay(
        user,
        storeId,
        orderId,
        id,
        body.courierId(),
        Couriers.clean(body.courierCode()),
        body.amount());
  }

  @PutMapping("/shifts/{shiftId}/debt-payments/{id}")
  ShiftView putDebtPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID shiftId,
      @PathVariable UUID id,
      @Valid @RequestBody CreditRequest body) {
    return shifts.collectDebt(user, storeId, shiftId, id, body.customerId(), body.amount());
  }

  @PutMapping("/payments/{paymentId}/refunds/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putRefund(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID paymentId,
      @PathVariable UUID id,
      @Valid @RequestBody RefundRequest body) {
    payments.requestRefund(user, storeId, paymentId, id, body.amount(), body.reason().strip());
  }

  @GetMapping("/cash-approvals")
  List<CashApproval> listCashApprovals(CurrentUser user, @PathVariable UUID storeId) {
    return approvals.pending(user, storeId);
  }

  @PutMapping("/refunds/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putRefundDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody CashDecisionRequest body) {
    approvals.decideRefund(user, storeId, id, body.approve());
  }

  @PutMapping("/cash-movements/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putMovementDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody CashDecisionRequest body) {
    approvals.decideMovement(user, storeId, id, body.approve());
  }

  @GetMapping("/days/{date}")
  DayView getDay(CurrentUser user, @PathVariable UUID storeId, @PathVariable LocalDate date) {
    return approvals.day(user, storeId, date);
  }
}
