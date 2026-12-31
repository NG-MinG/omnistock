package vn.omnistock.webshop.internal;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.StockHolds;

/** Giữ hàng cho đơn chưa soạn. Nơi gọi đã khóa trang của cửa hàng, nên các đơn đi lần lượt. */
@Component
@RequiredArgsConstructor
class OrderHolds {
  private final StockHolds holds;

  /**
   * @param quotes theo đúng thứ tự các dòng của đơn
   */
  void hold(WebOrder order, List<MenuQuotes.Quote> quotes) {
    var wanted =
        IntStream.range(0, quotes.size())
            .mapToObj(i -> {
              var line = order.lines().get(i);
              return new StockHolds.Wanted(line.itemId(), line.quantity(), line.measured());
            })
            .toList();
    var lacking = holds.hold(order.storeId(), order.id(), order.expiresAt(), wanted);
    if (!lacking.isEmpty()) {
      throw BusinessException.conflict(
          "OUT_OF_STOCK",
          "Không còn đủ: "
              + quotes.stream()
                  .filter(q -> lacking.contains(q.itemId()))
                  .map(MenuQuotes.Quote::name)
                  .distinct()
                  .collect(Collectors.joining(", ")));
    }
  }
}
