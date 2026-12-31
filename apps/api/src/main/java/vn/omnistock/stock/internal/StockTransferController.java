package vn.omnistock.stock.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.stock.internal.StockDocument.Counted;
import vn.omnistock.stock.internal.StockViews.StockTransfers;
import vn.omnistock.tenancy.CurrentUser;

/** Chuyển kho giữa các cửa hàng: docs/specs/INV-7. */
@RestController
@RequestMapping("/api/v1/stores/{storeId}/stock-transfers")
@RequiredArgsConstructor
class StockTransferController {
  private final StockTransferService transfers;

  record StockTransferLineRequest(
      @NotNull UUID stockItemId,
      @NotNull @Min(1) @Max(StockController.MAX_QUANTITY) Long quantity) {}

  record StockTransferRequest(
      @NotNull UUID toStoreId,
      @Size(max = 200) @Nullable String note,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid StockTransferLineRequest> lines) {
    @AssertTrue(message = "mỗi nguyên liệu chỉ ghi một dòng")
    boolean isEachItemOnce() {
      return lines == null
          || StockController.distinct(lines.stream().map(l -> l == null ? null : l.stockItemId()));
    }
  }

  record StockReceivedLineRequest(
      @NotNull UUID stockItemId,
      @NotNull @Min(0) @Max(StockController.MAX_QUANTITY) Long quantity,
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

  record StockTransferReceiptRequest(
      @NotEmpty @Size(max = 200) List<@NotNull @Valid StockReceivedLineRequest> lines) {
    @AssertTrue(message = "mỗi nguyên liệu chỉ ghi một dòng")
    boolean isEachItemOnce() {
      return lines == null
          || StockController.distinct(lines.stream().map(l -> l == null ? null : l.stockItemId()));
    }
  }

  @GetMapping
  StockTransfers listStockTransfers(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam @Nullable UUID before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return transfers.list(user, storeId, before, size);
  }

  @PutMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockTransfer(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StockTransferRequest body) {
    transfers.send(
        user,
        storeId,
        id,
        new StockTransfer.Content(
            body.toStoreId(),
            StockController.clean(body.note()),
            body.lines().stream().map(l -> new Counted(l.stockItemId(), l.quantity())).toList()));
  }

  @PutMapping("/{id}/receipt")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockTransferReceipt(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StockTransferReceiptRequest body) {
    transfers.receive(
        user,
        storeId,
        id,
        body.lines().stream()
            .map(l ->
                new Counted(
                    l.stockItemId(), l.quantity(), l.expiresOn(), StockBatch.lotOf(l.lot())))
            .toList());
  }

  @PutMapping("/{id}/cancellation")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStockTransferCancellation(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    transfers.cancel(user, storeId, id);
  }
}
