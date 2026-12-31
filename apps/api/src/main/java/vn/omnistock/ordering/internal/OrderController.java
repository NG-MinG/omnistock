package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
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
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.internal.SalesOrder.Source;
import vn.omnistock.ordering.internal.TakeawayService.NewOrder;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class OrderController {
  /** Gạch, vít bán hàng nghìn một lần. */
  static final int MAX_QUANTITY = 99_999;

  /** Mặt hàng gọi hay mang đi mà quá mức này là gõ nhầm. */
  private static final int MAX_PORTIONS = 999;

  /** Chỉ chữ, số và vài dấu nối, để tìm lại được và không lẫn chữ trông giống nhau. */
  private static final String CODE = "[A-Za-z0-9][A-Za-z0-9._/-]{2,29}";

  private final OrderService orders;
  private final CancelService cancels;
  private final TakeawayService takeaways;
  private final SalesReportService reports;

  record RoundItem(
      @NotNull UUID itemId,
      @NotNull @Size(max = 50) List<@NotNull UUID> optionIds,
      @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity,
      @Min(1) @Max(Measure.MOST) @Nullable Integer measured,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "mỗi lần cân là một dòng riêng")
    boolean isWeighedOnce() {
      return measured == null || quantity == null || quantity == 1;
    }

    RoundLine toLine() {
      return new RoundLine(itemId, optionIds, quantity, measured, clean(note));
    }
  }

  record RoundRequest(@NotNull @Size(min = 1, max = 100) List<@NotNull @Valid RoundItem> lines) {
    @AssertTrue(message = "mỗi dòng tối đa " + MAX_PORTIONS)
    boolean isPortionsSane() {
      return portionsSane(lines);
    }
  }

  private static boolean portionsSane(@Nullable List<RoundItem> lines) {
    return lines == null
        || lines.stream()
            .allMatch(l -> l == null || l.quantity() == null || l.quantity() <= MAX_PORTIONS);
  }

  /** {@code channel} trống là tại cửa hàng; {@code channelCode} bắt buộc khi kênh là sàn. */
  record TakeawayRequest(
      @Nullable SalesChannel channel,
      @Pattern(regexp = CODE) @Nullable String channelCode,
      @Size(max = 40) @Nullable String guest,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid RoundItem> lines) {
    @AssertTrue(message = "mỗi dòng tối đa " + MAX_PORTIONS)
    boolean isPortionsSane() {
      return portionsSane(lines);
    }

    @AssertTrue(message = "đơn trên sàn phải có mã đơn của sàn, kênh khác thì không")
    boolean isChannelCodeFitting() {
      return codeFits(channel, channelCode);
    }
  }

  /**
   * {@code customerId}: khách đã chọn, để tính giá nhóm và tích điểm (docs/specs/CAT-11). {@code
   * quoteId}: đơn là một chuyến của báo giá này (docs/specs/ORD-9).
   */
  record CounterSaleRequest(
      @Nullable SalesChannel channel,
      @Pattern(regexp = CODE) @Nullable String channelCode,
      @Size(max = 40) @Nullable String guest,
      @Nullable UUID customerId,
      @Nullable UUID quoteId,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid RoundItem> lines) {
    @AssertTrue(message = "đơn trên sàn phải có mã đơn của sàn, kênh khác thì không")
    boolean isChannelCodeFitting() {
      return codeFits(channel, channelCode);
    }
  }

  private static boolean codeFits(@Nullable SalesChannel channel, @Nullable String code) {
    return (channel != null && channel.marketplace()) == (code != null);
  }

  private static Source source(@Nullable SalesChannel channel, @Nullable String code) {
    if (channel == SalesChannel.WEB) {
      throw BusinessException.invalid("WEB_ONLY", "Đơn web chỉ có khi khách đặt trên trang web");
    }
    return new Source(
        channel == null ? SalesChannel.DIRECT : channel,
        code == null ? null : code.toUpperCase(Locale.ROOT));
  }

  record CancelItemRequest(
      @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity,
      @NotNull CancelReason reason,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "phải ghi rõ lý do khác")
    boolean isReasonExplained() {
      return reason != CancelReason.OTHER || clean(note) != null;
    }
  }

  record SurchargeWaiverRequest(@NotBlank @Size(max = 200) String reason) {}

  record CancelDecisionRequest(@NotNull Boolean approve) {}

  @GetMapping("/orders")
  List<OrderListEntry> listOrders(
      CurrentUser user, @PathVariable UUID storeId, @RequestParam LocalDate date) {
    return orders.ordersOn(user, storeId, date);
  }

  @GetMapping("/orders/search")
  FoundOrders searchOrders(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam @Size(min = 2, max = 200) String q,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return orders.ordersWith(user, storeId, q, new Period(from, to));
  }

  @GetMapping("/orders/open")
  List<OrderListEntry> listOpenOrders(CurrentUser user, @PathVariable UUID storeId) {
    return orders.openOrders(user, storeId);
  }

  @GetMapping("/sales-report")
  SalesReport getSalesReport(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return reports.report(user, storeId, new Period(from, to));
  }

  @PutMapping("/takeaways/{id}")
  OrderView putTakeaway(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody TakeawayRequest body) {
    return takeaways.create(
        user,
        storeId,
        id,
        new NewOrder(
            OrderKind.TAKEAWAY,
            source(body.channel(), body.channelCode()),
            clean(body.guest()),
            null,
            null,
            body.lines().stream().map(RoundItem::toLine).toList()));
  }

  @PutMapping("/takeaways/{id}/handed-over")
  OrderView putTakeawayHandedOver(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return takeaways.handOver(user, storeId, id, OrderKind.TAKEAWAY);
  }

  @PutMapping("/deliveries/{id}/handed-over")
  OrderView putDeliveryHandedOver(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return takeaways.handOver(user, storeId, id, OrderKind.DELIVERY);
  }

  @PutMapping("/counter-sales/{id}")
  OrderView putCounterSale(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody CounterSaleRequest body) {
    return takeaways.create(
        user,
        storeId,
        id,
        new NewOrder(
            OrderKind.COUNTER,
            source(body.channel(), body.channelCode()),
            clean(body.guest()),
            body.customerId(),
            body.quoteId(),
            body.lines().stream().map(RoundItem::toLine).toList()));
  }

  @PutMapping("/counter-sales/{id}/handed-over")
  OrderView putCounterSaleHandedOver(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return takeaways.handOver(user, storeId, id, OrderKind.COUNTER);
  }

  @GetMapping("/orders/{id}")
  OrderView getOrder(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return orders.order(user, storeId, id);
  }

  @PutMapping("/orders/{id}/rounds/{roundId}")
  OrderView putRound(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID roundId,
      @Valid @RequestBody RoundRequest body) {
    return orders.sendRound(
        user, storeId, id, roundId, body.lines().stream().map(RoundItem::toLine).toList());
  }

  @PutMapping("/orders/{id}/surcharge-waived")
  OrderView putSurchargeWaived(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody SurchargeWaiverRequest body) {
    return orders.waiveSurcharge(user, storeId, id, body.reason().strip());
  }

  @PutMapping("/order-lines/{id}/cancel-requests/{requestId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCancelRequest(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID requestId,
      @Valid @RequestBody CancelItemRequest body) {
    cancels.request(
        user, storeId, id, requestId, body.quantity(), body.reason(), clean(body.note()));
  }

  /** Người xin hủy trước vì quá lâu không ai duyệt; quản lý xem lại sau. */
  @PutMapping("/cancel-requests/{id}/applied")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCancelApplied(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    cancels.apply(user, storeId, id);
  }

  @GetMapping("/cancel-requests")
  List<CancelRequestView> listCancelRequests(CurrentUser user, @PathVariable UUID storeId) {
    return cancels.pending(user, storeId);
  }

  @PutMapping("/cancel-requests/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCancelDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody CancelDecisionRequest body) {
    cancels.decide(user, storeId, id, body.approve());
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
