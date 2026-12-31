package vn.omnistock.stock.internal;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.stock.internal.StockViews.StockLotView;
import vn.omnistock.tenancy.CurrentUser;

/** Tra số lô ở mọi cửa hàng được vào: docs/specs/INV-12. */
@RestController
@RequestMapping("/api/v1/stock-lots")
@RequiredArgsConstructor
class StockLotController {
  private final StockLotService lots;

  @GetMapping
  List<StockLotView> findStockLots(
      CurrentUser user,
      @RequestParam
          @Size(max = StockBatchController.MAX_LOT)
          @Pattern(regexp = "\\s*\\S.*\\S\\s*", message = "gõ ít nhất 2 ký tự")
          String lot) {
    return lots.find(user, Objects.requireNonNull(StockBatch.lotOf(lot)));
  }
}
