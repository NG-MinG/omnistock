package vn.omnistock.stock.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.HashSet;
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
import vn.omnistock.stock.internal.PurchasingViews.DebtLedger;
import vn.omnistock.stock.internal.PurchasingViews.MarginReport;
import vn.omnistock.stock.internal.PurchasingViews.PurchaseOrderView;
import vn.omnistock.stock.internal.PurchasingViews.SupplierDebtView;
import vn.omnistock.stock.internal.SupplierEntry.PaidBy;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PurchasingController {
  /** Một tỷ đồng mỗi dòng: quá đó gần như chắc là gõ thừa số 0. */
  private static final long MAX_AMOUNT = 1_000_000_000L;

  private final SupplierService suppliers;
  private final PurchaseOrderService orders;
  private final SupplierBillService bills;
  private final MarginService margins;

  record SupplierRequest(
      @NotBlank @Size(max = 100) String name,
      @Size(max = 20) @Nullable String phone,
      @Min(0) @Max(365) @Nullable Integer termDays,
      @NotNull Boolean active,
      @Valid @Nullable SupplierDetails details,
      @Nullable Integer version) {}

  record SupplierPaymentRequest(
      @NotNull PaidBy method,
      @NotNull @Min(1) @Max(MAX_AMOUNT) Long amount,
      @Size(max = 200) @Nullable String note) {}

  record DebtAdjustmentRequest(
      @NotNull @Min(-MAX_AMOUNT) @Max(MAX_AMOUNT) Long amount,
      @NotBlank @Size(max = 200) String note) {
    @AssertTrue(message = "số tiền phải khác 0")
    boolean isAmountGiven() {
      return amount == null || amount != 0;
    }
  }

  record PurchaseLineRequest(
      @NotNull UUID stockItemId,
      @NotNull @Min(1) @Max(StockController.MAX_QUANTITY) Long quantity,
      @Min(0) @Max(MAX_AMOUNT) @Nullable Long amount) {}

  record PurchaseOrderRequest(
      @NotNull UUID supplierId,
      @Size(max = 200) @Nullable String note,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid PurchaseLineRequest> lines) {
    @AssertTrue(message = "mỗi nguyên liệu chỉ ghi một dòng")
    boolean isEachItemOnce() {
      var seen = new HashSet<@Nullable UUID>();
      return lines == null
          || lines.stream().allMatch(l -> seen.add(l == null ? null : l.stockItemId()));
    }
  }

  record BillLineRequest(
      @NotNull UUID stockItemId, @NotNull @Min(0) @Max(MAX_AMOUNT) Long amount) {}

  record SupplierBillRequest(
      @Nullable UUID supplierId,
      @Nullable UUID replaces,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid BillLineRequest> lines) {}

  @GetMapping("/stores/{storeId}/suppliers")
  List<SupplierDebtView> listSuppliers(CurrentUser user, @PathVariable UUID storeId) {
    return suppliers.list(user, storeId);
  }

  @PutMapping("/suppliers/{id}")
  Supplier.SupplierView putSupplier(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody SupplierRequest body) {
    return suppliers.save(
        user,
        new Supplier.SupplierView(
            id,
            body.name().strip(),
            StockController.clean(body.phone()),
            body.termDays(),
            body.active(),
            body.details() == null ? null : body.details().cleaned(),
            body.version()));
  }

  @GetMapping("/stores/{storeId}/suppliers/{id}/entries")
  DebtLedger getSupplierLedger(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @RequestParam @Nullable Long before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return suppliers.ledger(user, storeId, id, before, size);
  }

  @PutMapping("/stores/{storeId}/suppliers/{id}/payments/{paymentId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putSupplierPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID paymentId,
      @Valid @RequestBody SupplierPaymentRequest body) {
    suppliers.pay(
        user,
        storeId,
        id,
        paymentId,
        body.method(),
        body.amount(),
        StockController.clean(body.note()));
  }

  @PutMapping("/stores/{storeId}/suppliers/{id}/adjustments/{adjustmentId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putDebtAdjustment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID adjustmentId,
      @Valid @RequestBody DebtAdjustmentRequest body) {
    suppliers.adjust(user, storeId, id, adjustmentId, body.amount(), body.note().strip());
  }

  @GetMapping("/stores/{storeId}/purchase-orders")
  List<PurchaseOrderView> listPurchaseOrders(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam @Nullable UUID before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return orders.recent(user, storeId, before, size);
  }

  @PutMapping("/stores/{storeId}/purchase-orders/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPurchaseOrder(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody PurchaseOrderRequest body) {
    orders.place(
        user,
        storeId,
        id,
        new PurchaseOrder.Content(
            body.supplierId(),
            StockController.clean(body.note()),
            body.lines().stream()
                .map(l -> new PurchaseOrder.OrderedLine(l.stockItemId(), l.quantity(), l.amount()))
                .toList()));
  }

  @PutMapping("/stores/{storeId}/purchase-orders/{id}/cancellation")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPurchaseCancellation(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    orders.cancel(user, storeId, id);
  }

  @PutMapping("/stores/{storeId}/stock-documents/{id}/bills/{billId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putSupplierBill(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID billId,
      @Valid @RequestBody SupplierBillRequest body) {
    bills.bill(
        user,
        storeId,
        id,
        billId,
        new SupplierBillService.Content(
            body.supplierId(),
            body.replaces(),
            body.lines().stream()
                .map(l -> new SupplierBill.BilledLine(l.stockItemId(), l.amount()))
                .toList()));
  }

  @GetMapping("/stores/{storeId}/margin-report")
  MarginReport getMarginReport(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return margins.report(user, storeId, new Period(from, to));
  }
}
