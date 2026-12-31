package vn.omnistock.promotion.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.LoyaltyRules.Rate;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.promotion.internal.PromotionViews.BillLoyalty;
import vn.omnistock.promotion.internal.PromotionViews.FormulaResult;
import vn.omnistock.promotion.internal.PromotionViews.MemberLedger;
import vn.omnistock.promotion.internal.PromotionViews.ProgramView;
import vn.omnistock.promotion.internal.PromotionViews.VoucherUseView;
import vn.omnistock.promotion.internal.PromotionViews.VoucherView;
import vn.omnistock.promotion.internal.Voucher.VoucherSpec;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PromotionController {
  private static final long MAX_AMOUNT = 1_000_000_000L;
  private static final int MAX_EARN_PERMILLE = 200;
  private static final int MAX_BOOST_DAYS = 92;
  private static final Set<Integer> BOOSTS = Set.of(15, 20, 30, 50);
  private static final String OLD_PAGE = "trang đang mở là bản cũ, hãy tải lại trang";
  private static final int POINT_STEP = 1000;
  private static final String CODE = "[A-Z0-9]{3,20}";
  private static final String CLOCK = "([01][0-9]|2[0-3]):[0-5][0-9]";
  private static final String NOT_A_CLOCK = "giờ viết dạng 06:30";
  private static final int MAX_ITEMS = 500;
  private static final List<Integer> WHOLE_WEEK = List.of(1, 2, 3, 4, 5, 6, 7);

  private final PointBook points;
  private final LoyaltyRulebook rulebook;
  private final VoucherBook vouchers;
  private final BillLoyaltyService bills;

  record TierRequest(
      @NotBlank @Size(max = 30) String name,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long minSpent,
      @NotNull(message = OLD_PAGE) @Min(0) @Max(MAX_EARN_PERMILLE) Integer permille) {}

  /** Đúng một trong hai mã. */
  record RateRequest(
      @Nullable UUID itemId,
      @Nullable UUID categoryId,
      @NotNull @Min(0) @Max(MAX_EARN_PERMILLE) Integer permille) {
    @AssertTrue(message = "chọn một món hoặc một nhóm")
    boolean isOneTarget() {
      return (itemId == null) != (categoryId == null);
    }
  }

  /** {@code tenths}: 15 là nhân 1,5. */
  record BoostRequest(
      @NotBlank @Size(max = 60) String name,
      @NotNull Integer tenths,
      @NotNull LocalDate startsOn,
      @NotNull LocalDate endsOn,
      @Nullable @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String from,
      @Nullable @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String to,
      @Nullable @Size(min = 1, max = 7, message = "chọn ít nhất một ngày")
          List<@NotNull @Min(1) @Max(7) Integer> days,
      @Nullable @Size(max = 200) List<@NotNull UUID> storeIds) {
    @AssertTrue(message = "chỉ nhân 1,5, 2, 3 hoặc 5 lần")
    boolean isKnownBoost() {
      return tenths == null || BOOSTS.contains(tenths);
    }

    @AssertTrue(message = "ngày kết thúc phải từ ngày bắt đầu, dài nhất 92 ngày")
    boolean isDatesInOrder() {
      return startsOn == null
          || endsOn == null
          || (!endsOn.isBefore(startsOn)
              && ChronoUnit.DAYS.between(startsOn, endsOn) < MAX_BOOST_DAYS);
    }

    @AssertTrue(message = "cần cả giờ bắt đầu và giờ kết thúc, và phải khác nhau")
    boolean isClockRange() {
      return from == null ? to == null : to != null && !from.equals(to);
    }

    Boost boost() {
      return new Boost(
          name.strip(),
          tenths,
          startsOn,
          endsOn,
          from,
          to,
          days == null ? WHOLE_WEEK : days.stream().distinct().sorted().toList(),
          storeIds == null ? List.of() : storeIds.stream().distinct().sorted().toList());
    }
  }

  record LimitsRequest(
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long minBill,
      @Nullable @Min(1) @Max(MAX_AMOUNT) Long maxPoints,
      @NotNull @Min(POINT_STEP) @Max(MAX_AMOUNT) Long minUse,
      @NotNull @Min(1) @Max(100) Integer maxUsePercent) {
    @AssertTrue(message = "điểm dùng ít nhất theo bội 1.000")
    boolean isRound() {
      return minUse == null || minUse % POINT_STEP == 0;
    }
  }

  record TrialItem(@NotNull UUID itemId, @NotNull @Min(1) @Max(MAX_AMOUNT) Long paid) {}

  /**
   * Thử công thức, kể cả bản chưa lưu.
   *
   * @param tier thứ tự hạng trong {@code program}, từ 0
   * @param at ngày giờ trên đồng hồ của quán
   */
  record TrialRequest(
      @NotNull @Valid ProgramRequest program,
      @NotNull @Min(0) Integer tier,
      @NotNull UUID storeId,
      @NotNull LocalDateTime at,
      @NotNull @Size(min = 1, max = 50) List<@NotNull @Valid TrialItem> items) {
    @AssertTrue(message = "không có hạng này")
    boolean isTierKnown() {
      return program == null
          || program.tiers() == null
          || tier == null
          || tier < program.tiers().size();
    }
  }

  record ProgramRequest(
      @NotNull Boolean enabled,
      @NotNull @Min(1) @Max(36) Integer months,
      @NotNull @Size(min = 1, max = 5) List<@NotNull @Valid TierRequest> tiers,
      @NotNull(message = OLD_PAGE) @Size(max = 200) List<@NotNull @Valid RateRequest> rates,
      @NotNull(message = OLD_PAGE) @Size(max = 20) List<@NotNull @Valid BoostRequest> boosts,
      @NotNull(message = OLD_PAGE) @Valid LimitsRequest limits,
      @Nullable Integer version) {
    @AssertTrue(message = "hạng đầu bắt đầu từ 0 đồng; hạng sau phải mua nhiều hơn hạng trước")
    boolean isTiersRising() {
      return !complete()
          || (tiers.getFirst().minSpent() == 0
              && IntStream.range(1, tiers.size())
                  .allMatch(i -> tiers.get(i).minSpent() > tiers.get(i - 1).minSpent()));
    }

    @AssertTrue(message = "hạng cao không được tích ít hơn hạng thấp")
    boolean isPermilleRising() {
      return !complete()
          || IntStream.range(1, tiers.size())
              .allMatch(i -> tiers.get(i).permille() >= tiers.get(i - 1).permille());
    }

    @AssertTrue(message = "mỗi món, mỗi nhóm chỉ có một mức riêng")
    boolean isRatesDistinct() {
      return rates == null
          || rates.stream().anyMatch(r -> r == null || !r.isOneTarget())
          || rates.stream().map(r -> r.itemId() + "/" + r.categoryId()).distinct().count()
              == rates.size();
    }

    @SuppressWarnings("NullAway") // chạy trước khi biết các trường đã đủ
    private boolean complete() {
      return tiers != null
          && !tiers.isEmpty()
          && tiers.stream()
              .allMatch(t -> t != null && t.minSpent() != null && t.permille() != null);
    }

    LoyaltyRules rules() {
      return new LoyaltyRules(
          enabled,
          months,
          tiers.stream().map(t -> new Tier(t.name().strip(), t.minSpent(), t.permille())).toList(),
          rates.stream()
              .map(r -> new Rate(r.itemId(), r.categoryId(), r.permille()))
              .sorted(Comparator.comparing(Rate::key))
              .toList(),
          boosts.stream().map(BoostRequest::boost).toList(),
          new PointLimits(
              limits.minBill(), limits.maxPoints(), limits.minUse(), limits.maxUsePercent()));
    }
  }

  record PointAdjustmentRequest(
      @NotNull @Min(-MAX_AMOUNT) @Max(MAX_AMOUNT) Long points,
      @NotBlank @Size(max = 200) String note) {
    @AssertTrue(message = "số điểm phải khác 0")
    boolean isPointsGiven() {
      return points == null || points != 0;
    }
  }

  /** Điều kiện nào trống thì không giới hạn. */
  record VoucherRequest(
      @NotNull @Pattern(regexp = CODE, message = "từ 3 đến 20 chữ in hoa không dấu hoặc số")
          String code,
      @NotBlank @Size(max = 100) String name,
      @Min(1) @Max(100) @Nullable Integer percent,
      @NotNull @Min(1) @Max(MAX_AMOUNT) Long amount,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long minSubtotal,
      @NotNull LocalDate startsOn,
      @NotNull LocalDate endsOn,
      @NotNull @Min(1) @Max(100_000) Integer maxUses,
      @NotNull Boolean oncePerCustomer,
      @Nullable @Size(max = 200) List<@NotNull UUID> storeIds,
      @Nullable @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String from,
      @Nullable @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String to,
      @Nullable @Size(min = 1, max = 7, message = "chọn ít nhất một ngày")
          List<@NotNull @Min(1) @Max(7) Integer> days,
      @Nullable @Size(max = MAX_ITEMS) List<@NotNull UUID> itemIds,
      @Nullable @Size(max = 200) List<@NotNull UUID> categoryIds,
      @Nullable @Size(max = 4) List<@NotNull SalesChannel> channels) {
    @AssertTrue(message = "chỉ chọn Tại quán, Web, Zalo, Facebook")
    boolean isOwnChannels() {
      return channels == null
          || channels.stream().allMatch(c -> c != null && c != SalesChannel.QR && !c.marketplace());
    }

    @AssertTrue(message = "ngày kết thúc phải từ ngày bắt đầu trở đi")
    boolean isDatesInOrder() {
      return startsOn == null || endsOn == null || !endsOn.isBefore(startsOn);
    }

    @AssertTrue(message = "cần cả giờ bắt đầu và giờ kết thúc, và phải khác nhau")
    boolean isClockRange() {
      return from == null ? to == null : to != null && !from.equals(to);
    }

    VoucherSpec spec() {
      return new VoucherSpec(
          code,
          name.strip(),
          percent,
          amount,
          minSubtotal,
          startsOn,
          endsOn,
          maxUses,
          oncePerCustomer,
          storeIds == null ? List.of() : storeIds.stream().distinct().sorted().toList(),
          from,
          to,
          days == null ? WHOLE_WEEK : days.stream().distinct().sorted().toList(),
          itemIds == null ? List.of() : itemIds.stream().distinct().sorted().toList(),
          categoryIds == null ? List.of() : categoryIds.stream().distinct().sorted().toList(),
          channels == null ? List.of() : channels.stream().distinct().sorted().toList());
    }
  }

  record MemberRequest(@Nullable UUID customerId) {}

  record VoucherUseRequest(@NotNull @Pattern(regexp = CODE) String code) {}

  record PointUseRequest(
      @NotNull @Min(POINT_STEP) @Max(MAX_AMOUNT) Long points,
      @NotBlank @Size(max = 20) String phone) {
    @AssertTrue(message = "dùng điểm theo bội 1.000")
    boolean isRound() {
      return points == null || points % POINT_STEP == 0;
    }
  }

  /** {@code waiting}: bill chưa giảm, đang chờ người khác duyệt. */
  record BenefitResult(boolean waiting) {}

  @GetMapping("/loyalty/program")
  ProgramView getLoyaltyProgram(CurrentUser user) {
    return rulebook.program(user);
  }

  @PutMapping("/loyalty/program")
  ProgramView putLoyaltyProgram(CurrentUser user, @Valid @RequestBody ProgramRequest body) {
    return rulebook.change(user, body.rules(), body.version());
  }

  @PostMapping("/loyalty/program/trial")
  FormulaResult tryLoyaltyProgram(CurrentUser user, @Valid @RequestBody TrialRequest body) {
    var rules = body.program().rules();
    return rulebook.tryOut(
        user,
        rules,
        rules.tiers().get(body.tier()),
        body.storeId(),
        FormulaClock.at(body.at()),
        body.items().stream()
            .collect(
                Collectors.toMap(
                    TrialItem::itemId, TrialItem::paid, Long::sum, LinkedHashMap::new)));
  }

  @GetMapping("/loyalty/members/{customerId}")
  MemberLedger getMemberLedger(
      CurrentUser user,
      @PathVariable UUID customerId,
      @RequestParam @Nullable Long before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return points.ledger(user, customerId, before, size);
  }

  @GetMapping("/loyalty/members/{customerId}/entries/{entryId}")
  FormulaResult getPointEntryFormula(
      CurrentUser user, @PathVariable UUID customerId, @PathVariable long entryId) {
    return points.explain(user, customerId, entryId);
  }

  @PutMapping("/loyalty/members/{customerId}/adjustments/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPointAdjustment(
      CurrentUser user,
      @PathVariable UUID customerId,
      @PathVariable UUID id,
      @Valid @RequestBody PointAdjustmentRequest body) {
    points.adjust(user, customerId, id, body.points(), body.note().strip());
  }

  @GetMapping("/vouchers")
  List<VoucherView> listVouchers(CurrentUser user) {
    return vouchers.list(user);
  }

  @PutMapping("/vouchers/{id}")
  VoucherView putVoucher(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody VoucherRequest body) {
    return vouchers.create(user, id, body.spec());
  }

  @PutMapping("/vouchers/{id}/stopped")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putVoucherStopped(CurrentUser user, @PathVariable UUID id) {
    vouchers.stop(user, id);
  }

  @GetMapping("/vouchers/{id}/uses")
  List<VoucherUseView> listVoucherUses(CurrentUser user, @PathVariable UUID id) {
    return vouchers.uses(user, id);
  }

  @GetMapping("/stores/{storeId}/orders/{orderId}/member")
  BillLoyalty getBillMember(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return bills.of(user, storeId, orderId);
  }

  @PutMapping("/stores/{storeId}/orders/{orderId}/member")
  BillLoyalty putBillMember(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @Valid @RequestBody MemberRequest body) {
    return bills.attach(user, storeId, orderId, body.customerId());
  }

  @PutMapping("/stores/{storeId}/orders/{orderId}/vouchers/{id}")
  BenefitResult putBillVoucher(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody VoucherUseRequest body) {
    return new BenefitResult(bills.useVoucher(user, storeId, orderId, id, body.code()));
  }

  @PutMapping("/stores/{storeId}/orders/{orderId}/points/{id}")
  BenefitResult putBillPoints(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @PathVariable UUID id,
      @Valid @RequestBody PointUseRequest body) {
    return new BenefitResult(
        bills.usePoints(user, storeId, orderId, id, body.points(), body.phone()));
  }
}
