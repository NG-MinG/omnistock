package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class WarrantyController {
  /** 3 tới 48 ký tự, không kể khoảng trắng chen giữa. */
  private static final String SERIAL = "\\s*(?:[!-~]\\s*){3,48}";

  private final WarrantyService warranties;

  record SerialRequest(
      @NotNull UUID itemId,
      @NotNull
          @Size(max = 100)
          @Pattern(regexp = SERIAL, message = "serial cần 3 đến 48 chữ số, chữ cái không dấu")
          String serial) {}

  @GetMapping("/orders/{orderId}/warranties")
  OrderWarranties getOrderWarranties(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return warranties.of(user, storeId, orderId);
  }

  @PutMapping("/orders/{orderId}/warranties/{id}")
  OrderWarranties putWarranty(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody SerialRequest body) {
    return warranties.record(user, storeId, orderId, id, body.itemId(), body.serial());
  }

  @PutMapping("/warranties/{id}/voided")
  OrderWarranties putWarrantyVoided(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return warranties.cancel(user, storeId, id);
  }
}
