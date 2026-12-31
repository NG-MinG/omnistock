package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/revenue-years/{year}")
@RequiredArgsConstructor
class RevenueYearController {
  private static final long MAX_AMOUNT = 1_000_000_000_000L;

  private final RevenueYearService revenue;

  /** Bỏ trống {@code mark} là không nhắc. */
  record RevenueMarkRequest(
      @Min(1) @Max(MAX_AMOUNT) @Nullable Long mark,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long soldBefore,
      @Nullable Integer version) {}

  @GetMapping
  RevenueYear getRevenueYear(CurrentUser user, @PathVariable int year) {
    return revenue.read(user, year);
  }

  @PutMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putRevenueMark(
      CurrentUser user, @PathVariable int year, @Valid @RequestBody RevenueMarkRequest body) {
    revenue.change(user, year, body.mark(), body.soldBefore(), body.version());
  }
}
