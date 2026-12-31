package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/trade")
@RequiredArgsConstructor
class TradeController {
  private final TradeService service;

  /** {@code line} trống: chỉ chọn nhóm, chưa chọn ngành cụ thể. */
  record TradeRequest(@NotNull Tenant.Trade trade, @Nullable BusinessLine line) {
    @AssertTrue(message = BusinessLine.MISFIT)
    boolean isLineFitting() {
      return line == null || line.trade() == trade;
    }
  }

  @PutMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putTrade(CurrentUser user, @Valid @RequestBody TradeRequest request) {
    service.change(user, request.trade(), request.line());
  }
}
