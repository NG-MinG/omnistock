package vn.omnistock.einvoice.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.einvoice.internal.InvoiceRecord.Correction;
import vn.omnistock.einvoice.internal.InvoiceService.Ask;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceDetail;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceSummary;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceView;
import vn.omnistock.einvoice.internal.InvoiceViews.MissingInvoice;
import vn.omnistock.einvoice.internal.InvoiceViews.OrderInvoice;
import vn.omnistock.ordering.Period;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class InvoiceController {
  private final InvoiceService service;

  /** {@code version}: chỉ cần khi sửa yêu cầu đã có. */
  record InvoiceRequestBody(
      @NotNull UUID orderId,
      @NotNull @Valid Buyer buyer,
      @NotNull Boolean fromCustomer,
      @Nullable Integer version) {}

  record InvoiceCancelBody(@NotBlank @Size(max = 200) String reason) {}

  /** {@code corrects} và {@code reason}: chỉ khi đính chính lần ghi trước. */
  record InvoiceRecordBody(
      @NotNull @Valid IssuedInvoice invoice,
      @Nullable UUID corrects,
      @Size(max = 200) @Nullable String reason) {
    @AssertTrue(message = "Đính chính thì phải ghi lý do")
    boolean isCorrectionComplete() {
      return (corrects == null) == (reason == null || reason.isBlank());
    }

    @Nullable Correction correction() {
      return corrects == null || reason == null ? null : new Correction(corrects, reason.strip());
    }
  }

  record InvoiceCodeView(String code) {}

  record InvoiceExportBody(@NotNull LocalDate from, @NotNull LocalDate to) {}

  @GetMapping("/orders/{orderId}/invoice")
  OrderInvoice getOrderInvoice(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return service.ofOrder(user, storeId, orderId);
  }

  @PutMapping("/orders/{orderId}/invoice-code")
  InvoiceCodeView putInvoiceCode(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return new InvoiceCodeView(service.code(user, storeId, orderId));
  }

  @PutMapping("/invoices/{id}")
  InvoiceView putInvoice(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody InvoiceRequestBody body) {
    return service.ask(
        user,
        storeId,
        id,
        new Ask(body.orderId(), body.buyer().cleaned(), body.fromCustomer(), body.version()));
  }

  @PutMapping("/invoices/{id}/cancelled")
  InvoiceView putInvoiceCancelled(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody InvoiceCancelBody body) {
    return service.cancel(user, storeId, id, body.reason().strip());
  }

  @PutMapping("/invoices/{id}/records/{recordId}")
  InvoiceDetail putInvoiceRecord(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID recordId,
      @Valid @RequestBody InvoiceRecordBody body) {
    return service.record(user, storeId, id, recordId, body.invoice(), body.correction());
  }

  @GetMapping("/invoices")
  List<InvoiceView> listInvoices(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam InvoiceStatus status,
      @RequestParam(required = false) @Nullable UUID before,
      @RequestParam(defaultValue = "50") @Min(1) @Max(201) int size) {
    return service.list(user, storeId, new Period(from, to), status, before, size);
  }

  @GetMapping("/invoices/{id}")
  InvoiceDetail getInvoice(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return service.get(user, storeId, id);
  }

  @GetMapping("/invoice-summary")
  InvoiceSummary getInvoiceSummary(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return service.summary(user, storeId, new Period(from, to));
  }

  @GetMapping("/missing-invoices")
  List<MissingInvoice> listMissingInvoices(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam(required = false) @Nullable UUID before,
      @RequestParam(defaultValue = "50") @Min(1) @Max(201) int size) {
    return service.missing(user, storeId, new Period(from, to), before, size);
  }

  /** Trình duyệt tự dựng tệp CSV; ở đây ghi lại ai đã lấy. */
  @PostMapping("/invoices/export")
  List<InvoiceView> exportInvoices(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody InvoiceExportBody body) {
    return service.export(user, storeId, new Period(body.from(), body.to()));
  }
}
