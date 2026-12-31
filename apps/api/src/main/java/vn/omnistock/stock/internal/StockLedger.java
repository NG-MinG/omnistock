package vn.omnistock.stock.internal;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.Measure;
import vn.omnistock.ordering.ItemCancelled;
import vn.omnistock.ordering.ItemsReturned;
import vn.omnistock.ordering.ItemsSentToKitchen;
import vn.omnistock.stock.internal.StockEntry.Kind;
import vn.omnistock.stock.internal.StockEntry.Source;

/**
 * Nơi duy nhất ghi sổ kho và đổi tồn. Chạy trong transaction của việc gây ra nó, và phải trước khi
 * việc đó ghi nhật ký. Quy tắc: docs/specs/INV-1.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockLedger {
  private final StockLevelRepository levels;
  private final StockEntryRepository entries;
  private final RecipeRepository recipes;

  @EventListener
  public void on(ItemsSentToKitchen event) {
    var targets =
        event.lines().stream()
            .flatMap(l ->
                Stream.concat(targets(l), l.parts().stream().map(ItemsSentToKitchen.Part::itemId)))
            .distinct()
            .toList();
    var recipeById =
        recipes.findAllById(targets).stream()
            .collect(Collectors.toMap(Recipe::id, Function.identity()));
    var sold = new ArrayList<StockEntry>();
    for (var line : event.lines()) {
      var source =
          new Source(
              event.storeId(), event.roundId(), line.position(), line.quantity(), event.senderId());
      perPortion(line, recipeById)
          .forEach((stockItem, quantity) -> {
            if (quantity > 0) { // vài gam của thứ dùng rất ít có thể tròn về 0
              sold.add(
                  new StockEntry(
                          source,
                          Kind.SOLD,
                          stockItem,
                          -Math.multiplyExact(quantity, line.quantity()))
                      .forItem(line.itemId()));
            }
          });
    }
    record(event.storeId(), sold, true);
  }

  private static Map<UUID, Long> perPortion(
      ItemsSentToKitchen.Line line, Map<UUID, Recipe> recipeById) {
    var needed = new HashMap<UUID, Long>();
    var measured = line.measured();
    if (measured == null) {
      addTo(needed, recipeById.get(line.itemId()), 1);
    } else {
      addWeighed(needed, recipeById.get(line.itemId()), measured);
    }
    line.optionIds().forEach(id -> addTo(needed, recipeById.get(id), 1));
    line.parts().forEach(p -> addTo(needed, recipeById.get(p.itemId()), p.quantity()));
    return needed;
  }

  private static void addTo(Map<UUID, Long> needed, @Nullable Recipe recipe, int times) {
    if (recipe != null) {
      recipe
          .lines()
          .forEach(i ->
              needed.merge(
                  i.stockItemId(), Math.multiplyExact(i.quantity(), times), Math::addExact));
    }
  }

  /** Định lượng món cân là cho một kg (docs/specs/CAT-12, quy tắc 6). */
  private static void addWeighed(Map<UUID, Long> needed, @Nullable Recipe recipe, int measured) {
    if (recipe != null) {
      recipe
          .lines()
          .forEach(i ->
              needed.merge(i.stockItemId(), Measure.share(i.quantity(), measured), Math::addExact));
    }
  }

  private static Stream<UUID> targets(ItemsSentToKitchen.Line line) {
    return Stream.concat(Stream.of(line.itemId()), line.optionIds().stream());
  }

  /** Dựa vào chính dòng sổ lúc bán, không vào định lượng hiện tại. */
  @EventListener
  public void on(ItemCancelled event) {
    var source =
        new Source(event.storeId(), event.requestId(), 0, event.quantity(), event.approvedBy());
    var changes = new ArrayList<StockEntry>();
    for (var sold :
        entries.findAllBySourceIdAndSourceLineAndKind(
            event.roundId(), event.position(), Kind.SOLD)) {
      long back = -sold.quantity() / sold.portions() * event.quantity();
      changes.add(
          new StockEntry(source, Kind.SALE_CANCELLED, sold.stockItemId(), back)
              .costing(sold.unitCost()));
      if (event.cooked()) {
        changes.add(
            new StockEntry(source, Kind.WRITTEN_OFF, sold.stockItemId(), -back)
                .costing(sold.unitCost()));
      }
    }
    record(event.storeId(), changes, false);
  }

  /** Như món hủy: dựa vào dòng sổ lúc bán. Hàng hỏng vào sổ rồi ra ngay, để thấy được cả hai. */
  @EventListener
  public void on(ItemsReturned event) {
    var changes = new ArrayList<StockEntry>();
    for (var line : event.lines()) {
      var source =
          new Source(
              event.storeId(),
              event.returnId(),
              line.position(),
              line.quantity(),
              event.approvedBy());
      for (var sold :
          entries.findAllBySourceIdAndSourceLineAndKind(
              line.roundId(), line.soldPosition(), Kind.SOLD)) {
        long back = -sold.quantity() / sold.portions() * line.quantity();
        changes.add(
            new StockEntry(source, Kind.SALE_RETURNED, sold.stockItemId(), back)
                .costing(sold.unitCost()));
        if (line.damaged()) {
          changes.add(
              new StockEntry(source, Kind.WRITTEN_OFF, sold.stockItemId(), -back)
                  .costing(sold.unitCost()));
        }
      }
    }
    record(event.storeId(), changes, false);
  }

  void apply(StockDocument document, UUID approvedBy) {
    var source = new Source(document.storeId(), document.id(), 0, 1, approvedBy);
    record(
        document.storeId(),
        document.changes().entrySet().stream()
            .map(c -> new StockEntry(source, document.entryKind(), c.getKey(), c.getValue()))
            .toList(),
        true);
  }

  void sendOut(StockTransfer transfer) {
    var source = new Source(transfer.fromStoreId(), transfer.id(), 0, 1, transfer.sentBy());
    record(
        transfer.fromStoreId(),
        transfer.lines().stream()
            .map(l ->
                new StockEntry(source, Kind.TRANSFERRED_OUT, l.stockItemId(), -l.sent())
                    .costing(l.unitCost()))
            .toList(),
        false);
  }

  /** Vào sổ đủ số đã gửi rồi ghi riêng phần lệch, để hàng thiếu dọc đường không biến mất. */
  void takeIn(StockTransfer transfer) {
    var gaps = new ArrayList<StockEntry>();
    var source = new Source(transfer.toStoreId(), transfer.id(), 0, 1, transfer.closedBy());
    var received = transfer.received();
    for (int i = 0; i < received.size(); i++) {
      var line = transfer.lines().get(i);
      long gap = received.get(i) - line.sent();
      if (gap != 0) {
        gaps.add(
            new StockEntry(source, Kind.TRANSFER_GAP, line.stockItemId(), gap)
                .costing(line.unitCost()));
      }
    }
    arrive(transfer, source, received, gaps);
  }

  void bringBack(StockTransfer transfer) {
    var source = new Source(transfer.fromStoreId(), transfer.id(), 0, 1, transfer.closedBy());
    arrive(
        transfer,
        source,
        transfer.lines().stream().map(StockTransfer.Line::sent).toList(),
        List.of());
  }

  private void arrive(
      StockTransfer transfer, Source source, List<Long> quantities, List<StockEntry> gaps) {
    var changes = new ArrayList<StockEntry>();
    transfer
        .lines()
        .forEach(l ->
            changes.add(
                new StockEntry(source, Kind.TRANSFERRED_IN, l.stockItemId(), l.sent())
                    .costing(l.unitCost())));
    changes.addAll(gaps);
    record(source.storeId(), changes, false);
    levels.blend(
        source.storeId(),
        transfer.stockItemIds().toArray(UUID[]::new),
        quantities.toArray(Long[]::new),
        transfer.lines().stream().map(StockTransfer.Line::unitCost).toArray(Long[]::new));
  }

  /** Khóa như {@link #lock}, trả giá vốn; thứ chưa biết giá thì không có trong kết quả. */
  Map<UUID, Long> lockCosts(UUID storeId, List<UUID> stockItemIds) {
    var costs = new HashMap<UUID, Long>();
    add(storeId, stockItemIds.stream().collect(Collectors.toMap(id -> id, id -> 0L)))
        .forEach((id, balance) -> {
          var cost = balance.getUnitCost();
          if (cost != null) {
            costs.put(id, cost);
          }
        });
    return costs;
  }

  /** Khóa các nguyên liệu này tới lúc commit và trả tồn hiện tại. */
  Map<UUID, Long> lock(UUID storeId, List<UUID> stockItemIds) {
    return add(storeId, stockItemIds.stream().collect(Collectors.toMap(id -> id, id -> 0L)))
        .entrySet()
        .stream()
        .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().getOnHand()));
  }

  /**
   * Tính lại giá vốn bình quân khi ghi giá một phiếu nhập. Chỉ phần còn lại trong kho làm đổi giá;
   * hàng đã bán giữ giá đã chụp.
   *
   * @param before thành tiền ghi lần trước của phiếu này; rỗng nếu ghi lần đầu
   */
  void reprice(StockDocument receipt, Map<UUID, Long> amounts, Map<UUID, Long> before) {
    var ids = receipt.stockItemIds();
    lock(receipt.storeId(), ids);
    var lines = receipt.totals();
    levels.reprice(
        receipt.storeId(),
        ids.toArray(UUID[]::new),
        lines.stream().map(StockDocument.Line::quantity).toArray(Long[]::new),
        ids.stream().map(amounts::get).toArray(Long[]::new),
        ids.stream().map(before::get).toArray(Long[]::new));
  }

  private void record(UUID storeId, List<StockEntry> changes, boolean atCurrentCost) {
    if (changes.isEmpty()) {
      return;
    }
    var balances =
        add(
            storeId,
            changes.stream()
                .collect(
                    Collectors.toMap(
                        StockEntry::stockItemId, StockEntry::quantity, Math::addExact)));
    if (atCurrentCost) {
      changes.stream()
          .filter(e -> e.kind() != Kind.RECEIVED) // giá hàng nhập nằm ở bản ghi giá
          .forEach(
              e -> e.costing(Objects.requireNonNull(balances.get(e.stockItemId())).getUnitCost()));
    }
    entries.saveAll(changes);
  }

  private Map<UUID, StockLevelRepository.Balance> add(UUID storeId, Map<UUID, Long> changes) {
    var ids = changes.keySet().toArray(UUID[]::new);
    var quantities = Stream.of(ids).map(changes::get).toArray(Long[]::new);
    return levels.add(storeId, ids, quantities).stream()
        .collect(
            Collectors.toMap(StockLevelRepository.Balance::getStockItemId, Function.identity()));
  }
}
