package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.payment.internal.DepositViews.DepositView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}/deposits")
@RequiredArgsConstructor
class DepositController {
  private static final long MOST = 1_000_000_000L;

  private final DepositService deposits;

  record DepositRequest(
      @NotBlank @Size(max = 60) String guestName,
      @Size(max = 20) @Nullable String phone,
      @Size(max = 200) @Nullable String note,
      @Nullable UUID bookingId,
      @NotNull @Min(1) @Max(MOST) Long amount) {
    Deposit.Content content() {
      return new Deposit.Content(
          guestName.strip(),
          PhoneNumber.of(phone),
          note == null || note.isBlank() ? null : note.strip(),
          bookingId,
          amount);
    }
  }

  record DepositUseRequest(@NotNull UUID orderId, @NotNull @Min(1) @Max(MOST) Long amount) {}

  record DepositEndRequest(
      @NotNull @Min(1) @Max(MOST) Long amount, @NotBlank @Size(max = 200) String reason) {}

  @GetMapping
  List<DepositView> listDeposits(CurrentUser user, @PathVariable UUID storeId) {
    return deposits.list(user, storeId);
  }

  @GetMapping("/bookings")
  List<UUID> listBookingsWithDeposit(CurrentUser user, @PathVariable UUID storeId) {
    return deposits.bookingsWithDeposit(user, storeId);
  }

  @PutMapping("/{id}")
  DepositView putDeposit(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody DepositRequest body) {
    return deposits.take(user, storeId, id, body.content());
  }

  @PutMapping("/{id}/uses/{paymentId}")
  DepositView putDepositUse(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID paymentId,
      @Valid @RequestBody DepositUseRequest body) {
    return deposits.use(user, storeId, id, paymentId, body.orderId(), body.amount());
  }

  @PutMapping("/{id}/returns/{movementId}")
  DepositView putDepositReturn(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID movementId,
      @Valid @RequestBody DepositEndRequest body) {
    return deposits.giveBack(user, storeId, id, movementId, body.amount(), body.reason().strip());
  }

  @PutMapping("/{id}/kept")
  DepositView putDepositKept(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody DepositEndRequest body) {
    return deposits.keep(user, storeId, id, body.amount(), body.reason().strip());
  }
}
