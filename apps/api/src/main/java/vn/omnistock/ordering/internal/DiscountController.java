package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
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
import vn.omnistock.ordering.internal.DiscountPolicy.Limits;
import vn.omnistock.ordering.internal.OrderDiscount.Terms;
import vn.omnistock.ordering.internal.OrderDiscount.Why;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class DiscountController {
  private static final long MAX_AMOUNT = 1_000_000_000L;

  private final DiscountService discounts;

  record DiscountRequest(
      @Min(1) @Max(100) @Nullable Integer percent,
      @Min(1) @Max(MAX_AMOUNT) @Nullable Long amount,
      @NotNull DiscountReason reason,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "chọn phần trăm hoặc số tiền")
    boolean isOneKind() {
      return (percent == null) != (amount == null);
    }

    @AssertTrue(message = "phải ghi rõ lý do khác")
    boolean isReasonExplained() {
      return explained(reason, note);
    }
  }

  record GiftRequest(
      @NotNull @Min(1) @Max(OrderController.MAX_QUANTITY) Integer quantity,
      @NotNull DiscountReason reason,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "phải ghi rõ lý do khác")
    boolean isReasonExplained() {
      return explained(reason, note);
    }
  }

  record DiscountDecisionRequest(@NotNull Boolean approve) {}

  record DiscountPolicyRequest(
      @NotNull @Min(0) @Max(100) Integer cashierPercent,
      @NotNull @Min(0) @Max(100) Integer managerPercent) {
    @AssertTrue(message = "mức của thu ngân không được cao hơn quản lý")
    boolean isCashierNotAboveManager() {
      return cashierPercent == null || managerPercent == null || cashierPercent <= managerPercent;
    }
  }

  /** {@code PENDING}: chưa giảm, đang chờ người khác duyệt. */
  record DiscountResult(DiscountStatus status) {}

  @PutMapping("/orders/{id}/discounts/{discountId}")
  DiscountResult putDiscount(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID discountId,
      @Valid @RequestBody DiscountRequest body) {
    return new DiscountResult(
        discounts.discountOrder(
            user,
            storeId,
            id,
            discountId,
            Terms.manual(body.percent(), body.amount()),
            new Why(body.reason(), clean(body.note()))));
  }

  @PutMapping("/order-lines/{id}/gifts/{discountId}")
  DiscountResult putGift(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID discountId,
      @Valid @RequestBody GiftRequest body) {
    return new DiscountResult(
        discounts.giftLine(
            user,
            storeId,
            id,
            discountId,
            body.quantity(),
            new Why(body.reason(), clean(body.note()))));
  }

  @GetMapping("/discounts")
  List<DiscountRequestView> listDiscountRequests(CurrentUser user, @PathVariable UUID storeId) {
    return discounts.pending(user, storeId);
  }

  @PutMapping("/discounts/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putDiscountDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody DiscountDecisionRequest body) {
    discounts.decide(user, storeId, id, body.approve());
  }

  @PutMapping("/discounts/{id}/removed")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putDiscountRemoved(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    discounts.remove(user, storeId, id);
  }

  @GetMapping("/discount-policy")
  Limits getDiscountPolicy(CurrentUser user, @PathVariable UUID storeId) {
    return discounts.policy(user, storeId);
  }

  @PutMapping("/discount-policy")
  Limits putDiscountPolicy(
      CurrentUser user,
      @PathVariable UUID storeId,
      @Valid @RequestBody DiscountPolicyRequest body) {
    return discounts.changePolicy(
        user, storeId, new Limits(body.cashierPercent(), body.managerPercent()));
  }

  private static boolean explained(@Nullable DiscountReason reason, @Nullable String note) {
    return reason != DiscountReason.OTHER || clean(note) != null;
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
