package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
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
@RequestMapping("/api/v1/stores/{storeId}/service-charge")
@RequiredArgsConstructor
class ServiceChargeController {
  private final ServiceChargeService charges;

  /** Phần trăm trên tiền món sau giảm; 0 là không thu. */
  record ServiceChargeView(int percent) {}

  record ServiceChargeRequest(@NotNull @Min(0) @Max(ServiceCharge.MAX_PERCENT) Integer percent) {}

  @GetMapping
  ServiceChargeView getServiceCharge(CurrentUser user, @PathVariable UUID storeId) {
    return new ServiceChargeView(charges.percent(user, storeId));
  }

  @PutMapping
  ServiceChargeView putServiceCharge(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody ServiceChargeRequest body) {
    return new ServiceChargeView(charges.change(user, storeId, body.percent()));
  }
}
