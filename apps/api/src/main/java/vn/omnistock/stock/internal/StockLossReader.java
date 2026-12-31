package vn.omnistock.stock.internal;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.stock.StockLosses;
import vn.omnistock.stock.internal.StockEntryRepository.Sale;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockLossReader implements StockLosses {
  private final StockEntryRepository entries;
  private final StockItemRepository items;

  @Override
  public List<Loss> since(UUID storeId, Collection<UUID> stockItemIds, LocalDate from) {
    var byItem =
        entries.documentLosses(storeId, stockItemIds, from).stream()
            .collect(Collectors.groupingBy(StockEntryRepository.DocumentLoss::stockItemId));
    var sales =
        entries.sales(storeId, stockItemIds, from).stream()
            .collect(Collectors.toMap(Sale::stockItemId, s -> s));
    return byItem.entrySet().stream()
        .map(e -> {
          var sale = sales.getOrDefault(e.getKey(), new Sale(e.getKey(), 0, 0));
          return new Loss(
              e.getKey(),
              -e.getValue().stream().mapToLong(StockEntryRepository.DocumentLoss::quantity).sum(),
              // Bán trước kỳ rồi hủy, trả trong kỳ thì ra số âm; coi như kỳ này chưa bán.
              Math.max(0, sale.quantity()),
              Math.max(0, sale.portions()),
              e.getValue().stream()
                  .filter(d -> d.quantity() < 0)
                  .flatMap(d -> Stream.of(d.createdBy(), d.decidedBy()))
                  .distinct()
                  .toList());
        })
        .filter(l -> l.lost() > 0)
        .toList();
  }

  @Override
  public Map<UUID, Named> names(Collection<UUID> stockItemIds) {
    return items.findAllById(stockItemIds).stream()
        .collect(Collectors.toMap(StockItem::id, i -> new Named(i.name(), i.unit())));
  }
}
