package vn.omnistock.stock.internal;

import io.swagger.v3.oas.annotations.Hidden;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
import vn.omnistock.ordering.Period;
import vn.omnistock.stock.internal.LossViews.StockLossReport;
import vn.omnistock.stock.internal.StockViews.StockBarcode;
import vn.omnistock.stock.internal.StockViews.StockCard;
import vn.omnistock.stock.internal.StockViews.StockDocumentView;
import vn.omnistock.stock.internal.StockViews.StockLevelView;
import vn.omnistock.stock.internal.StockViews.StockReportRow;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class StockController {
  static final long MAX_QUANTITY = 1_000_000_000L;
  private static final long MAX_OTHER_COST = 10_000_000L;
  private static final long MAX_PER_PORTION = 1_000_000L;

  private final StockService stock;
  private final StockDocumentService documents;
  private final LossService losses;
  private final ChannelStockService channelStock;

  record ChannelStockBufferRequest(
      @NotNull @Min(0) @Max(999) Integer quantity, @Nullable Integer version) {}

  record ChannelReservationLineRequest(
      @NotNull UUID itemId, @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity) {}

  record ChannelReservationRequest(
      @NotNull java.time.Instant until,
      @NotEmpty @Size(max = 500) List<@NotNull @Valid ChannelReservationLineRequest> lines) {
    @AssertTrue(message = "mỗi mặt hàng chỉ được giữ một lần")
    boolean isEachItemOnce() {
      return lines == null || distinct(lines.stream().map(l -> l == null ? null : l.itemId()));
    }
  }

  @GetMapping("/stores/{storeId}/channel-stock/{channel}")
  ChannelStockService.Snapshot channelStock(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable SalesChannel channel) {
    return channelStock.read(user, storeId, channel);
  }

  @PutMapping("/stores/{storeId}/channel-stock/{channel}/buffer")
  ChannelStockService.Snapshot putChannelStockBuffer(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable SalesChannel channel,
      @Valid @RequestBody ChannelStockBufferRequest body) {
    return channelStock.buffer(user, storeId, channel, body.quantity(), body.version());
  }

  @PutMapping("/stores/{storeId}/channel-stock/{channel}/reservations/{id}")
  ChannelStockService.Snapshot putChannelReservation(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable SalesChannel channel,
      @PathVariable UUID id,
      @Valid @RequestBody ChannelReservationRequest body) {
    return channelStock.reserve(
        user,
        storeId,
        channel,
        id,
        body.until(),
        body.lines().stream()
            .map(l -> new ChannelStockService.ReservationLine(l.itemId(), l.quantity()))
            .toList());
  }

  @PutMapping("/stores/{storeId}/channel-stock/{channel}/reservations/{id}/close")
  ChannelStockService.Snapshot closeChannelReservation(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable SalesChannel channel,
      @PathVariable UUID id) {
    return channelStock.release(user, storeId, channel, id);
  }

  record StockItemRequest(
      @NotBlank @Size(max = 200) String name,
      @NotBlank @Size(max = 20) String unit,
      @NotNull @Min(0) @Max(MAX_QUANTITY) Long lowAt,
      @NotNull Boolean active,
      @Nullable UUID photoId,
      @Nullable Boolean tracksExpiry,
      @Nullable Integer version) {}

  record RecipeLineRequest(
      @NotNull UUID stockItemId, @NotNull @Min(1) @Max(MAX_PER_PORTION) Long quantity) {}

  record RecipeRequest(
      Recipe.@NotNull Target target,
      @NotNull @Size(max = 50) List<@NotNull @Valid RecipeLineRequest> lines,
      @Min(0) @Max(MAX_OTHER_COST) @Nullable Long otherCost,
      @Nullable Integer version) {
    @AssertTrue(message = "mỗi vật tư chỉ ghi một dòng")
    boolean isEachItemOnce() {
      return lines == null || distinct(lines.stream().map(l -> l == null ? null : l.stockItemId()));
    }
  }

  record StockDocumentLineRequest(
      @NotNull UUID stockItemId,
      @NotNull @Min(0) @Max(MAX_QUANTITY) Long quantity,
      @Nullable LocalDate expiresOn,
      @Size(max = StockBatchController.MAX_LOT) @Nullable String lot) {
    @AssertTrue(message = "ngày hết hạn chưa đúng")
    boolean isExpiryPlausible() {
      return StockBatchController.plausible(expiresOn);
    }

    @AssertTrue(message = "số lô phải đi kèm hạn dùng")
    boolean isLotDated() {
      return expiresOn != null || StockBatch.lotOf(lot) == null;
    }
  }

  record StockDocumentRequest(
      StockDocument.@NotNull Kind kind,
      @Nullable IssueReason reason,
      @Size(max = 200) @Nullable String note,
      @Nullable UUID photoId,
      @Nullable UUID supplierId,
      @Nullable UUID purchaseOrderId,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid StockDocumentLineRequest> lines) {
    @AssertTrue(message = "chỉ phiếu nhập và trả hàng mới có nhà cung cấp; trả hàng thì bắt buộc")
    boolean isSupplierFitting() {
      if (reason == IssueReason.RETURNED) {
        return supplierId != null;
      }
      return supplierId == null || kind == StockDocument.Kind.RECEIPT;
    }

    @AssertTrue(message = "nhận theo đơn đặt phải là phiếu nhập có nhà cung cấp")
    boolean isOrderFitting() {
      return purchaseOrderId == null || (kind == StockDocument.Kind.RECEIPT && supplierId != null);
    }

    @AssertTrue(message = "phiếu xuất phải có lý do")
    boolean isReasonGiven() {
      return (kind == StockDocument.Kind.ISSUE) == (reason != null);
    }

    @AssertTrue(message = "chỉ phiếu xuất mới kèm ảnh")
    boolean isPhotoAllowed() {
      return photoId == null || kind == StockDocument.Kind.ISSUE;
    }

    @AssertTrue(message = "phải ghi rõ lý do khác")
    boolean isReasonExplained() {
      return reason != IssueReason.OTHER || clean(note) != null;
    }

    @AssertTrue(message = "chỉ phiếu nhập mới ghi hạn dùng")
    boolean isExpiryAllowed() {
      return kind == StockDocument.Kind.RECEIPT
          || lines == null
          || lines.stream().allMatch(l -> l == null || l.expiresOn() == null);
    }

    @AssertTrue(message = "số lượng phải lớn hơn 0")
    boolean isQuantityPositive() {
      return kind == StockDocument.Kind.COUNT
          || lines == null
          || lines.stream().noneMatch(l -> l != null && Long.valueOf(0).equals(l.quantity()));
    }

    /** Hai dòng cùng hàng phải khác hạn hoặc khác lô; chỉ phiếu nhập có hạn. */
    @AssertTrue(message = "mỗi hàng, mỗi lô chỉ ghi một dòng")
    boolean isEachLotOnce() {
      return lines == null
          || lines.stream()
                  .filter(Objects::nonNull)
                  .map(
                      l -> Arrays.asList(l.stockItemId(), l.expiresOn(), StockBatch.lotOf(l.lot())))
                  .distinct()
                  .count()
              == lines.stream().filter(Objects::nonNull).count();
    }
  }

  /** {@code PENDING}: tồn chưa đổi, đang chờ người khác duyệt. */
  record StockDocumentResult(ApprovalStatus status) {}

  record StockDecisionRequest(@NotNull Boolean approve) {}

  @GetMapping("/stores/{storeId}/stock")
  List<StockLevelView> listStock(CurrentUser user, @PathVariable UUID storeId) {
    return stock.stock(user, storeId);
  }

  @GetMapping("/stores/{storeId}/stock/{id}/card")
  StockCard getStockCard(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @RequestParam @Nullable Long before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return stock.card(user, storeId, id, before, size);
  }

  @GetMapping("/stores/{storeId}/stock-barcodes")
  List<StockBarcode> listStockBarcodes(CurrentUser user, @PathVariable UUID storeId) {
    return stock.barcodes(user, storeId);
  }

  @GetMapping("/stores/{storeId}/stock-report")
  List<StockReportRow> getStockReport(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return stock.report(user, storeId, new Period(from, to));
  }

  @GetMapping("/stores/{storeId}/stock-losses")
  StockLossReport getStockLosses(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return losses.report(user, storeId, new Period(from, to));
  }

  @GetMapping("/stores/{storeId}/stock-losses/{userId}/documents")
  List<StockDocumentView> listStockLossDocuments(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID userId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return documents.losses(user, storeId, userId, new Period(from, to));
  }

  @GetMapping("/stores/{storeId}/stock-documents")
  List<StockDocumentView> listStockDocuments(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam @Nullable UUID before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return documents.recent(user, storeId, before, size);
  }

  @GetMapping("/stores/{storeId}/stock-approvals")
  List<StockDocumentView> listStockApprovals(CurrentUser user, @PathVariable UUID storeId) {
    return documents.pending(user, storeId);
  }

  @PutMapping("/stores/{storeId}/stock-documents/{id}")
  StockDocumentResult putStockDocument(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StockDocumentRequest body) {
    var lines =
        body.lines().stream()
            .map(l ->
                new StockDocument.Counted(
                    l.stockItemId(), l.quantity(), l.expiresOn(), StockBatch.lotOf(l.lot())))
            .toList();
    return new StockDocumentResult(
        documents.submit(
            user,
            storeId,
            id,
            new StockDocument.Content(
                body.kind(),
                body.reason(),
                clean(body.note()),
                body.photoId(),
                body.supplierId(),
                body.purchaseOrderId(),
                lines)));
  }

  record StockPhoto(UUID id) {}

  @PostMapping(path = "/stores/{storeId}/stock-photos", consumes = MediaType.IMAGE_JPEG_VALUE)
  StockPhoto postStockPhoto(
      CurrentUser user, @PathVariable UUID storeId, @RequestBody InputStreamResource body)
      throws IOException {
    try (var input = body.getInputStream()) {
      return new StockPhoto(documents.savePhoto(user, storeId, input));
    }
  }

  /** Trả tệp chứ không trả JSON nên web gọi riêng, không qua client sinh ra. */
  @Hidden
  @GetMapping("/stores/{storeId}/stock-documents/{id}/photo/{size}")
  ResponseEntity<byte[]> getStockPhoto(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable String size) {
    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_JPEG)
        .cacheControl(CacheControl.noStore())
        .body(documents.readPhoto(user, storeId, id, size));
  }

  @PutMapping("/stores/{storeId}/stock-documents/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StockDecisionRequest body) {
    documents.decide(user, storeId, id, body.approve());
  }

  @PutMapping("/stock-items/{id}")
  StockItem.StockItemView putStockItem(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody StockItemRequest body) {
    return stock.saveItem(
        user,
        new StockItem.StockItemView(
            id,
            body.name().strip(),
            body.unit().strip(),
            body.lowAt(),
            body.active(),
            body.photoId(),
            Boolean.TRUE.equals(body.tracksExpiry()),
            body.version()),
        body.tracksExpiry() == null);
  }

  @GetMapping("/recipes")
  List<Recipe.RecipeView> listRecipes(CurrentUser user) {
    return stock.recipes(user);
  }

  @PutMapping("/recipes/{id}")
  Recipe.RecipeView putRecipe(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody RecipeRequest body) {
    return stock.saveRecipe(
        user,
        id,
        body.target(),
        body.lines().stream()
            .map(l -> new Recipe.Ingredient(l.stockItemId(), l.quantity()))
            .toList(),
        body.otherCost(),
        body.version());
  }

  static boolean distinct(Stream<@Nullable UUID> ids) {
    var seen = new HashSet<@Nullable UUID>();
    return ids.allMatch(seen::add);
  }

  static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
