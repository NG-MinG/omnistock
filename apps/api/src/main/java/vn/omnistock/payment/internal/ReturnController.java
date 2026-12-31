package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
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
import vn.omnistock.catalog.Measure;
import vn.omnistock.ordering.OrderReturns.Request;
import vn.omnistock.ordering.OrderReturns.ReturnCondition;
import vn.omnistock.ordering.OrderReturns.ReturnReason;
import vn.omnistock.ordering.OrderReturns.Wanted;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.payment.internal.ReturnView.OrderReturnsView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class ReturnController {
  private static final int MAX_QUANTITY = 99_999;

  private final ReturnService returns;

  record ReturnLine(
      @NotNull UUID lineId,
      @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity,
      @NotNull ReturnCondition condition) {}

  /** Hàng bán nguyên món nên không có tùy chọn hay ghi chú cho bếp. */
  record ExchangeItem(
      @NotNull UUID itemId,
      @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity,
      @Min(1) @Max(Measure.MOST) @Nullable Integer measured) {
    @AssertTrue(message = "mỗi lần cân là một dòng riêng")
    boolean isWeighedOnce() {
      return measured == null || quantity == null || quantity == 1;
    }
  }

  /**
   * {@code amount}: số tiền hoàn đang hiện cho người lập phiếu. {@code serialIds}: các serial khách
   * mang trả; bỏ trống được khi đơn không ghi serial.
   */
  record ReturnRequest(
      @NotNull @Size(min = 1, max = 200) List<@NotNull @Valid ReturnLine> lines,
      @NotNull ReturnReason reason,
      @Size(max = 200) @Nullable String note,
      @NotNull @Min(0) Long amount,
      @NotNull @Size(max = 100) List<@NotNull @Valid ExchangeItem> exchange,
      @Nullable @Size(max = 500) List<@NotNull UUID> serialIds) {
    @AssertTrue(message = "phải ghi rõ lý do khác")
    boolean isReasonExplained() {
      return reason != ReturnReason.OTHER || (note != null && !note.isBlank());
    }

    @AssertTrue(message = "mỗi món, mỗi tình trạng chỉ ghi một lần")
    boolean isLinesDistinct() {
      return lines == null
          || lines.stream()
                  .filter(Objects::nonNull)
                  .map(l -> l.lineId() + " " + l.condition())
                  .distinct()
                  .count()
              == lines.size();
    }

    Request toRequest() {
      return new Request(
          lines.stream().map(l -> new Wanted(l.lineId(), l.quantity(), l.condition())).toList(),
          reason,
          note == null || note.isBlank() ? null : note.strip(),
          amount,
          exchange.stream()
              .map(
                  e -> new RoundLine(e.itemId(), List.of(), e.quantity(), e.measured(), null, null))
              .toList(),
          serialIds == null ? List.of() : serialIds);
    }
  }

  record ReturnDecisionRequest(@NotNull Boolean approve) {}

  @GetMapping("/orders/{orderId}/returns")
  OrderReturnsView getOrderReturns(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return returns.ofOrder(user, storeId, orderId);
  }

  @PutMapping("/orders/{orderId}/returns/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putReturn(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody ReturnRequest body) {
    returns.request(user, storeId, orderId, id, body.toRequest());
  }

  @PutMapping("/returns/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putReturnDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ReturnDecisionRequest body) {
    returns.decide(user, storeId, id, body.approve());
  }
}
