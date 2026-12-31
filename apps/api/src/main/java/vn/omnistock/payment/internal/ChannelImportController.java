package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.MarketItems.Listing;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.payment.internal.ChannelImportService.FileLine;
import vn.omnistock.payment.internal.ChannelImportService.FileOrder;
import vn.omnistock.payment.internal.ChannelImportService.Placed;
import vn.omnistock.payment.internal.ChannelImportViews.ImportResult;
import vn.omnistock.payment.internal.ChannelImportViews.Preview;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Nhập đơn từ file sàn (docs/specs/CHN-7). File đọc ở trình duyệt; ở đây không có chỗ nào nhận tên,
 * số điện thoại, địa chỉ người mua.
 */
@RestController
@RequestMapping("/api/v1/stores/{storeId}/channel-imports")
@RequiredArgsConstructor
class ChannelImportController {
  private static final long MAX_AMOUNT = 1_000_000_000L;
  private static final int MOST_LISTINGS = 2000;
  private static final int MOST_ORDERS = 500;
  private static final int MOST_AT_ONCE = 50;

  /** Như mã đơn sàn gõ tay ở CHN-0. */
  private static final String CODE = "[A-Za-z0-9][A-Za-z0-9._/-]{2,29}";

  private final ChannelImportService service;

  record ListingRequest(
      @Size(max = 100) @Nullable String sku,
      @Size(max = 300) @Nullable String name,
      @Size(max = 150) @Nullable String variant) {
    @AssertTrue(message = "cần mã hàng hoặc tên hàng")
    boolean isNamed() {
      return hasText(sku) || hasText(name);
    }

    private static boolean hasText(@Nullable String text) {
      return text != null && text.codePoints().anyMatch(Character::isLetterOrDigit);
    }

    Listing listing() {
      return new Listing(sku, name, variant);
    }
  }

  record PlacedRequest(@NotNull @Pattern(regexp = CODE) String code, @NotNull Instant orderedAt) {}

  record ChannelImportPreviewRequest(
      @NotNull SalesChannel channel,
      @NotEmpty @Size(max = MOST_ORDERS) List<@NotNull @Valid PlacedRequest> orders,
      @NotNull @Size(max = MOST_LISTINGS) List<@NotNull @Valid ListingRequest> listings) {}

  /**
   * {@code amount}: tiền cả dòng. {@code itemId}, {@code pieces}, {@code listPrice}: như phần xem
   * trước đang hiện; ghép hay giá vừa đổi thì đơn bị từ chối.
   */
  record ImportLineRequest(
      @NotNull @Valid ListingRequest listing,
      @NotNull @Min(1) @Max(ChannelImportService.MOST_PIECES) Integer quantity,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long amount,
      @Nullable UUID itemId,
      @Nullable Integer pieces,
      @Nullable Long listPrice) {}

  record ImportOrderRequest(
      @NotNull UUID id,
      @NotNull @Pattern(regexp = CODE) String code,
      @NotNull Instant orderedAt,
      @NotNull Boolean handedOver,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long voucher,
      @Nullable Long statedTotal,
      @NotEmpty @Size(max = 100) List<@NotNull @Valid ImportLineRequest> lines) {}

  record ChannelImportRequest(
      @NotNull SalesChannel channel,
      @NotNull @Min(0) @Max(MOST_LISTINGS) Integer skipped,
      @NotEmpty @Size(max = MOST_AT_ONCE) List<@NotNull @Valid ImportOrderRequest> orders) {
    @AssertTrue(message = "mỗi đơn chỉ gửi một lần")
    boolean isEachOnce() {
      return orders == null || (once(ImportOrderRequest::id) && once(o -> upper(o.code())));
    }

    private boolean once(Function<ImportOrderRequest, @Nullable Object> key) {
      return orders.stream().filter(Objects::nonNull).map(key).distinct().count() == orders.size();
    }
  }

  @PostMapping("/preview")
  Preview previewChannelImport(
      CurrentUser user,
      @PathVariable UUID storeId,
      @Valid @RequestBody ChannelImportPreviewRequest body) {
    return service.preview(
        user,
        storeId,
        body.channel(),
        body.orders().stream()
            .map(o -> new Placed(o.code().toUpperCase(Locale.ROOT), o.orderedAt()))
            .toList(),
        body.listings().stream().map(ListingRequest::listing).toList());
  }

  @PutMapping("/{id}/orders")
  List<ImportResult> putChannelImportOrders(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ChannelImportRequest body) {
    return service.record(
        user,
        storeId,
        id,
        body.channel(),
        body.skipped(),
        body.orders().stream().map(ChannelImportController::order).toList());
  }

  private static FileOrder order(ImportOrderRequest o) {
    return new FileOrder(
        o.id(),
        o.code().toUpperCase(Locale.ROOT),
        o.orderedAt(),
        o.handedOver(),
        o.voucher(),
        o.statedTotal(),
        o.lines().stream()
            .map(l ->
                new FileLine(
                    l.listing().listing(),
                    l.quantity(),
                    l.amount(),
                    l.itemId(),
                    l.pieces(),
                    l.listPrice()))
            .toList());
  }

  private static @Nullable String upper(@Nullable String code) {
    return code == null ? null : code.toUpperCase(Locale.ROOT);
  }

  @GetMapping("/handover")
  List<vn.omnistock.ordering.MarketOrders.Handover> handovers(
      CurrentUser user, @PathVariable UUID storeId) {
    return service.handovers(user, storeId);
  }

  @PutMapping("/handover/{orderId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void markHandedOver(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    service.markHandedOver(user, storeId, orderId);
  }
}
