package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.ordering.Period;
import vn.omnistock.payment.internal.ChannelPayout.Received;
import vn.omnistock.payment.internal.ChannelViews.ChannelAccount;
import vn.omnistock.payment.internal.ChannelViews.OwedOrders;
import vn.omnistock.payment.internal.ChannelViews.PayoutView;
import vn.omnistock.tenancy.CurrentUser;

/** Tiền sàn, đơn vị giao hàng còn nợ và đối soát (docs/specs/CHN-0, PAY-7-don-vi-giao-hang). */
@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class ChannelController {
  private static final long MAX_AMOUNT = 100_000_000_000L;

  private final ChannelBook book;

  /** {@code owed}: tổng các đơn màn hình đang hiện. {@code received}: số họ thật trả. */
  record PayoutRequest(
      @Nullable SalesChannel channel,
      @Nullable UUID courierId,
      @NotEmpty @Size(max = ChannelBook.MOST_ORDERS) Set<@NotNull UUID> orderIds,
      @NotNull @Min(-MAX_AMOUNT) @Max(MAX_AMOUNT) Long owed,
      @NotNull @Min(-MAX_AMOUNT) @Max(MAX_AMOUNT) Long received,
      @NotNull LocalDate paidOn,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "chọn một sàn hoặc một đơn vị giao hàng")
    boolean isHolderGiven() {
      return (channel == null) != (courierId == null);
    }
  }

  record PayoutReversalRequest(@NotBlank @Size(max = 200) String reason) {}

  @GetMapping("/channel-accounts")
  List<ChannelAccount> listChannelAccounts(CurrentUser user, @PathVariable UUID storeId) {
    return book.accounts(user, storeId);
  }

  @GetMapping("/channel-accounts/{account}")
  OwedOrders getChannelAccount(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable String account) {
    return book.owed(user, storeId, account);
  }

  @GetMapping("/channel-payouts")
  List<PayoutView> listChannelPayouts(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return book.payouts(user, storeId, new Period(from, to));
  }

  @PutMapping("/channel-payouts/{id}")
  PayoutView putChannelPayout(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody PayoutRequest body) {
    var note = body.note() == null || body.note().isBlank() ? null : body.note().strip();
    return book.settle(
        user,
        storeId,
        id,
        body.orderIds(),
        new Received(
            new Holder(body.channel(), body.courierId()),
            body.owed(),
            body.received(),
            body.paidOn(),
            note));
  }

  @PutMapping("/channel-payouts/{id}/reversal")
  PayoutView putChannelPayoutReversal(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody PayoutReversalRequest body) {
    return book.reverse(user, storeId, id, body.reason().strip());
  }
}
