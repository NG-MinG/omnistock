package vn.omnistock.einvoice.internal;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.Guest;

/** Đường công khai: chỉ thấy bill của mã trong header {@code X-Bill-Code}. */
@RestController
@RequestMapping("/api/v1/public/invoice")
@RequiredArgsConstructor
class GuestInvoiceController {
  private final GuestInvoiceService service;

  @GetMapping
  GuestInvoice getGuestInvoice(Guest guest) {
    return service.see(guest);
  }

  @PutMapping
  GuestInvoice putGuestInvoice(Guest guest, @Valid @RequestBody Buyer body) {
    return service.fill(guest, body.cleaned());
  }
}
