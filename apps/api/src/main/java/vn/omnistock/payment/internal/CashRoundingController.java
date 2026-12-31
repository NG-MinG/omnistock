package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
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
@RequestMapping("/api/v1/stores/{storeId}/cash-rounding")
@RequiredArgsConstructor
class CashRoundingController {
  private final CashRoundingService roundings;

  /** Bớt phần lẻ dưới {@code unit} đồng khi thu tiền mặt; 0 là thu đúng số. */
  record CashRoundingView(int unit) {}

  record CashRoundingRequest(@NotNull Integer unit) {
    @AssertTrue(message = "mức làm tròn là 0, 500 hoặc 1000")
    boolean isUnitKnown() {
      return unit == null || unit == 0 || unit == 500 || unit == CashRounding.MAX_UNIT;
    }
  }

  @GetMapping
  CashRoundingView getCashRounding(CurrentUser user, @PathVariable UUID storeId) {
    return new CashRoundingView(roundings.unit(user, storeId));
  }

  @PutMapping
  CashRoundingView putCashRounding(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody CashRoundingRequest body) {
    return new CashRoundingView(roundings.change(user, storeId, body.unit()));
  }
}
