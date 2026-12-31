package vn.omnistock.stock.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.ordering.MarketplaceItemsSold;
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

  @Override
  public Map<UUID, Long> sellableForChannel(
      UUID storeId, SalesChannel channel, Collection<UUID> itemIds) {
    var recipeById = recipesOf(itemIds);
    var stockItems = recipeStockItems(recipeById);
    var onHand = onHand(storeId, stockItems);
    var free = new HashMap<>(onHand);
    holds
        .heldExceptChannel(storeId, stockItems, Instant.now(), channel)
        .forEach(h -> free.merge(h.stockItemId(), -h.quantity(), Long::sum));
    return sellableOf(recipeById, free);
  }

  @Override
  public Set<UUID> holdForChannel(
      UUID storeId, UUID reservationId, SalesChannel channel, Instant until, List<Wanted> wanted) {
    var recipesByItem = recipesOf(wanted.stream().map(Wanted::itemId).toList());
    var byItem = new HashMap<UUID, Map<UUID, Long>>();
    for (var line : wanted) {
      var needed = new HashMap<UUID, Long>();
      for (var part : linesOf(recipesByItem, line.itemId())) {
        long each =
            line.measured() == null
                ? part.quantity()
                : Measure.share(part.quantity(), line.measured());
        needed.merge(part.stockItemId(), Math.multiplyExact(each, line.quantity()), Math::addExact);
      }
      byItem.put(line.itemId(), needed);
    }
    var needed = new HashMap<UUID, Long>();
    byItem.values().forEach(m -> m.forEach((id, q) -> needed.merge(id, q, Math::addExact)));
    if (needed.isEmpty()) {
      return Set.of();
    }
    var ids = needed.keySet().stream().sorted().toList();
    var free = free(storeId, ids, ledger.lock(storeId, ids));
    var lacking =
        needed.entrySet().stream()
            .filter(e -> free.getOrDefault(e.getKey(), 0L) < e.getValue())
            .map(Map.Entry::getKey)
            .collect(Collectors.toSet());
    if (!lacking.isEmpty()) {
      return wanted.stream()
          .filter(w ->
              byItem.getOrDefault(w.itemId(), Map.of()).keySet().stream()
                  .anyMatch(lacking::contains))
          .map(Wanted::itemId)
          .collect(Collectors.toSet());
    }
    holds.saveAll(
        wanted.stream()
            .flatMap(w ->
                byItem.getOrDefault(w.itemId(), Map.of()).entrySet().stream()
                    .map(e ->
                        new StockHold(
                            storeId,
                            reservationId,
                            e.getKey(),
                            e.getValue(),
                            until,
                            channel,
                            w.itemId(),
                            w.quantity())))
            .toList());
    return Set.of();
  }

  @Override
  public List<ChannelReservation> channelReservations(UUID storeId) {
    var groups = new java.util.LinkedHashMap<String, ChannelReservation>();
    for (var hold : holds.activeChannelHolds(storeId, Instant.now())) {
      if (hold.channel() == null || hold.targetItemId() == null || hold.targetQuantity() == null) {
        continue;
      }
      var key = hold.orderId() + ":" + hold.channel() + ":" + hold.targetItemId();
      groups.putIfAbsent(
          key,
          new ChannelReservation(
              hold.orderId(),
              hold.channel(),
              hold.targetItemId(),
              hold.targetQuantity(),
              hold.until()));
    }
    return List.copyOf(groups.values());
  }

  @Override
  public boolean channelReservationExists(UUID storeId, UUID reservationId) {
    return holds.existsByStoreIdAndOrderIdAndChannelIsNotNull(storeId, reservationId);
  }

  @Override
  public void releaseChannelReservation(UUID storeId, UUID reservationId) {
    holds
        .findAllByStoreIdAndOrderIdAndChannelIsNotNull(storeId, reservationId)
        .forEach(h -> h.keepUntil(Instant.now()));
  }

  @EventListener
  public void on(MarketplaceItemsSold event) {
    if (event.lines().isEmpty()) {
      return;
    }
    var itemIds = event.lines().stream().map(MarketplaceItemsSold.Line::itemId).distinct().toList();
    var byItem =
        event.lines().stream()
            .collect(
                Collectors.toMap(
                    MarketplaceItemsSold.Line::itemId,
                    MarketplaceItemsSold.Line::quantity,
                    Math::addExact));
    var locked = holds.lockChannelHolds(event.storeId(), event.channel(), itemIds, Instant.now());
    var grouped =
        locked.stream()
            .filter(h -> h.targetItemId() != null && h.targetQuantity() != null)
            .collect(
                Collectors.groupingBy(
                    h -> h.orderId() + ":" + h.targetItemId(),
                    java.util.LinkedHashMap::new,
                    Collectors.toList()));
    var reservationGroups =
        grouped.values().stream()
            .sorted(
                java.util.Comparator.comparing(
                        (List<StockHold> group) -> Objects.requireNonNull(group.getFirst().until()))
                    .thenComparing(group -> group.getFirst().orderId()))
            .toList();
    for (var group : reservationGroups) {
      var first = group.getFirst();
      UUID itemId = Objects.requireNonNull(first.targetItemId());
      int remaining = byItem.getOrDefault(itemId, 0);
      if (remaining > 0) {
        int consume = Math.min(remaining, Objects.requireNonNull(first.targetQuantity()));
        group.forEach(h -> h.consume(consume));
        byItem.put(itemId, remaining - consume);
      }
    }
  }

  private Map<UUID, Long> free(UUID storeId, List<UUID> stockItems, Map<UUID, Long> onHand) {
    var free = new HashMap<>(onHand);
    holds
        .held(storeId, stockItems, Instant.now())
        .forEach(h -> free.merge(h.stockItemId(), -h.quantity(), Long::sum));
    return free;
  }

  private Map<UUID, Long> onHand(UUID storeId, List<UUID> stockItems) {
    return levels
        .findAllById(stockItems.stream().map(id -> new StockLevel.Key(storeId, id)).toList())
        .stream()
        .collect(Collectors.toMap(l -> l.id().stockItemId(), StockLevel::onHand));
  }

  private static List<UUID> recipeStockItems(Map<UUID, Recipe> recipeById) {
    return recipeById.values().stream()
        .flatMap(r -> r.lines().stream())
        .map(Recipe.Ingredient::stockItemId)
        .distinct()
        .toList();
  }

  private static Map<UUID, Long> sellableOf(Map<UUID, Recipe> recipeById, Map<UUID, Long> free) {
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

  private Map<UUID, Recipe> recipesOf(Collection<UUID> itemIds) {
    return recipes.findAllById(itemIds.stream().distinct().toList()).stream()
        .collect(Collectors.toMap(Recipe::id, Function.identity()));
  }

  private static List<Recipe.Ingredient> linesOf(Map<UUID, Recipe> recipeById, UUID itemId) {
    var recipe = recipeById.get(itemId);
    return recipe == null ? List.of() : recipe.lines();
  }
}
