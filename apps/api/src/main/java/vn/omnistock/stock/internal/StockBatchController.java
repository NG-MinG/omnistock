package vn.omnistock.stock.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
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
import vn.omnistock.stock.internal.StockViews.StockBatchView;
import vn.omnistock.tenancy.CurrentUser;

/** Hạn dùng: docs/specs/INV-4. */
@RestController
@RequestMapping("/api/v1/stores/{storeId}/stock-batches")
@RequiredArgsConstructor
class StockBatchController {
  static final int MAX_LOT = 40;

  private final StockBatchService batches;

  record StockBatchRequest(
      @NotNull UUID stockItemId,
      @NotNull @Min(1) @Max(StockController.MAX_QUANTITY) Long quantity,
      @NotNull LocalDate expiresOn,
      @Size(max = MAX_LOT) @Nullable String lot) {
    @AssertTrue(message = "ngày hết hạn chưa đúng")
    boolean isExpiryPlausible() {
      return plausible(expiresOn);
    }
  }

  /** Bắt năm gõ nhầm; trống thì hợp lệ. */
  static boolean plausible(@Nullable LocalDate expiresOn) {
    return expiresOn == null || (expiresOn.getYear() >= 2000 && expiresOn.getYear() <= 2100);
  }

  @GetMapping
  List<StockBatchView> listStockBatches(CurrentUser user, @PathVariable UUID storeId) {
    return batches.list(user, storeId);
  }

  @PutMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockBatch(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StockBatchRequest body) {
    batches.note(
        user,
        storeId,
        id,
        new StockBatch.Content(
            body.stockItemId(), body.quantity(), body.expiresOn(), StockBatch.lotOf(body.lot())));
  }

  @PutMapping("/{id}/removal")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockBatchRemoval(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    batches.remove(user, storeId, id);
  }
}
