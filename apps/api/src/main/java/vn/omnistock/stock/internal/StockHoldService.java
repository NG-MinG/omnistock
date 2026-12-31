package vn.omnistock.stock.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.Measure;
import vn.omnistock.stock.StockHolds;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockHoldService implements StockHolds {
  private final StockHoldRepository holds;
  private final StockLevelRepository levels;
  private final RecipeRepository recipes;
  private final StockLedger ledger;

  @Override
  public Set<UUID> hold(UUID storeId, UUID orderId, Instant until, List<Wanted> wanted) {
    var recipeById = recipesOf(wanted.stream().map(Wanted::itemId).toList());
    var needed = new HashMap<UUID, Long>();
    for (var line : wanted) {
      var measured = line.measured();
      for (var part : linesOf(recipeById, line.itemId())) {
        // Định lượng mặt hàng cân là cho một kg, như lúc trừ kho.
        long each = measured == null ? part.quantity() : Measure.share(part.quantity(), measured);
        needed.merge(part.stockItemId(), Math.multiplyExact(each, line.quantity()), Math::addExact);
      }
    }
    if (needed.isEmpty()) {
      return Set.of();
    }
    // Khóa tồn trước rồi mới cộng số đang giữ: người đặt cùng mặt hàng phải chờ tới khi ta giữ
    // xong.
    var ids = List.copyOf(needed.keySet());
    var free = free(storeId, ids, ledger.lock(storeId, ids));
    var lacking =
        needed.entrySet().stream()
            .filter(e -> free.getOrDefault(e.getKey(), 0L) < e.getValue())
            .map(Map.Entry::getKey)
            .collect(Collectors.toSet());
    if (lacking.isEmpty()) {
      holds.saveAll(
          needed.entrySet().stream()
              .map(e -> new StockHold(storeId, orderId, e.getKey(), e.getValue(), until))
              .toList());
    }
    return wanted.stream()
        .map(Wanted::itemId)
        .filter(
            id -> linesOf(recipeById, id).stream().anyMatch(l -> lacking.contains(l.stockItemId())))
        .collect(Collectors.toSet());
  }

  @Override
  public void holdUntil(UUID orderId, Instant until) {
    holds.findAllByOrderId(orderId).forEach(h -> h.keepUntil(until));
  }

  @Override
  public Map<UUID, Long> sellable(UUID storeId, Collection<UUID> itemIds) {
    var recipeById = recipesOf(itemIds);
    var stockItems =
        recipeById.values().stream()
            .flatMap(r -> r.lines().stream())
            .map(Recipe.Ingredient::stockItemId)
            .distinct()
            .toList();
    var onHand =
        levels
            .findAllById(stockItems.stream().map(id -> new StockLevel.Key(storeId, id)).toList())
            .stream()
            .collect(Collectors.toMap(l -> l.id().stockItemId(), StockLevel::onHand));
    var free = free(storeId, stockItems, onHand);
    return recipeById.values().stream()
        .filter(r -> !r.lines().isEmpty())
        .collect(
            Collectors.toMap(
                Recipe::id,
                r ->
                    r.lines().stream()
                        .mapToLong(l -> free.getOrDefault(l.stockItemId(), 0L) / l.quantity())
                        .min()
                        .orElse(0)));
  }

  private Map<UUID, Long> free(UUID storeId, List<UUID> stockItems, Map<UUID, Long> onHand) {
    var free = new HashMap<>(onHand);
    holds
        .held(storeId, stockItems, Instant.now())
        .forEach(h -> free.merge(h.stockItemId(), -h.quantity(), Long::sum));
    return free;
  }

  private Map<UUID, Recipe> recipesOf(Collection<UUID> itemIds) {
    return recipes.findAllById(itemIds.stream().distinct().toList()).stream()
        .collect(Collectors.toMap(Recipe::id, Function.identity()));
  }

  private static List<Recipe.Ingredient> linesOf(Map<UUID, Recipe> recipeById, UUID itemId) {
    var recipe = recipeById.get(itemId);
    return recipe == null ? List.of() : recipe.lines();
  }
}
