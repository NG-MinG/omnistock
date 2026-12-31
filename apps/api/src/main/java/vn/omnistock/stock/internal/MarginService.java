package vn.omnistock.stock.internal;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.ordering.ItemSales;
import vn.omnistock.ordering.Period;
import vn.omnistock.stock.internal.PurchasingViews.MarginReport;
import vn.omnistock.stock.internal.PurchasingViews.MarginRow;
import vn.omnistock.stock.internal.PurchasingViews.TicketCost;
import vn.omnistock.stock.internal.StockEntryRepository.PortionCost;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Lãi gộp ước tính theo món. Cách tính: docs/specs/INV-5, quy tắc 11–14. */
@Service
@RequiredArgsConstructor
class MarginService {
  private final ItemSales sales;
  private final StockEntryRepository entries;
  private final StockLevelRepository levels;
  private final RecipeRepository recipes;
  private final MenuDirectory menu;
  private final StoreDirectory stores;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MarginReport report(CurrentUser user, UUID storeId, Period period) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.REPORTS);
    stores.requireAccess(user, storeId);
    var sold = sales.itemSales(storeId, period);
    var costs = portionCosts(storeId, period);
    long days = ChronoUnit.DAYS.between(period.from(), period.to()) + 1;
    var earlier =
        portionCosts(
            storeId, new Period(period.from().minusDays(days), period.to().minusDays(days)));
    var recipeByItem =
        recipes.findAllByTarget(Recipe.Target.ITEM).stream()
            .filter(r -> !r.lines().isEmpty() || r.otherCost() > 0)
            .collect(Collectors.toMap(Recipe::id, Function.identity()));
    var unknownCombos = addCombos(recipeByItem);
    var inTicket = ticketCost(sold.inTicket(), costs, recipeByItem, unknownCombos);
    var unitCosts =
        levels.findAllByIdStoreId(storeId).stream()
            .filter(l -> l.unitCost() != null)
            .collect(
                Collectors.toMap(
                    l -> l.id().stockItemId(), l -> Objects.requireNonNull(l.unitCost())));
    var rows = new ArrayList<MarginRow>();
    long cost = inTicket == null ? 0 : inTicket.cost();
    long unknownSales = 0;
    for (var item : sold.items()) {
      var recipe = recipeByItem.remove(item.itemId());
      long other = recipe == null ? 0 : recipe.otherCost();
      var known = unknownCombos.contains(item.itemId()) ? null : costs.get(item.itemId());
      if (known == null && recipe != null && recipe.lines().isEmpty()) {
        known = new PortionCost(item.itemId(), 0, 1); // chỉ khai chi phí nhỏ, không trừ kho
      }
      long portions = item.quantity() + item.gifts();
      long measured = item.measured();
      long otherTotal = measured > 0 ? Measure.share(other, measured) : other * portions;
      Long total = known == null ? null : costOf(known, portions) + otherTotal;
      if (total == null) {
        unknownSales += item.amount();
      } else {
        cost += total;
      }
      rows.add(
          new MarginRow(
              item.itemId(),
              item.name(),
              item.quantity(),
              item.gifts(),
              item.amount(),
              total == null || known == null
                  ? null
                  : measured > 0
                      ? Math.floorDiv(total * Measure.PER_UNIT + measured / 2, measured)
                      : costOf(known, 1) + other,
              // Kỳ trước chỉ biết số lần cân, không ra được giá một kg.
              measured > 0 ? null : perPortion(earlier.get(item.itemId()), other),
              recipe == null ? null : costNow(recipe, unitCosts),
              total,
              total == null ? null : item.amount() - total,
              measured,
              item.measure()));
    }
    recipeByItem
        .values()
        .forEach(r ->
            rows.add(
                new MarginRow(
                    r.id(),
                    null,
                    0,
                    0,
                    0,
                    null,
                    perPortion(earlier.get(r.id()), r.otherCost()),
                    costNow(r, unitCosts),
                    null,
                    null,
                    0,
                    null)));
    long returnedCost = toVnd(entries.returnedCost(storeId, period.from(), period.to()), 1);
    return new MarginReport(
        sold.sales(),
        sold.refunded(),
        unknownSales,
        cost,
        returnedCost,
        sold.sales() - sold.refunded() - unknownSales - cost + returnedCost,
        inTicket,
        rows);
  }

  /** Món theo vé không có giá bán riêng, nên tính lãi từng món sẽ ra lỗ sai. */
  private static @Nullable TicketCost ticketCost(
      List<ItemSales.TicketDish> dishes,
      Map<UUID, PortionCost> costs,
      Map<UUID, Recipe> recipeByItem,
      Set<UUID> unknownCombos) {
    if (dishes.isEmpty()) {
      return null;
    }
    long quantity = 0;
    long cost = 0;
    long unknown = 0;
    for (var dish : dishes) {
      quantity += dish.quantity();
      var recipe = recipeByItem.get(dish.itemId());
      var known = unknownCombos.contains(dish.itemId()) ? null : costs.get(dish.itemId());
      if (known == null && (recipe == null || !recipe.lines().isEmpty())) {
        unknown += dish.quantity();
        continue;
      }
      long other = recipe == null ? 0 : recipe.otherCost();
      cost +=
          (known == null ? 0 : costOf(known, dish.quantity()))
              + (dish.measured() > 0
                  ? Measure.share(other, dish.measured())
                  : other * dish.quantity());
    }
    return new TicketCost(quantity, cost, unknown);
  }

  /**
   * Định lượng của combo gộp cả các món bên trong.
   *
   * @return combo có món chưa khai định lượng: giá vốn tính ra sẽ thấp hơn thật nên coi là chưa
   *     biết
   */
  private Set<UUID> addCombos(Map<UUID, Recipe> recipeByItem) {
    var unknown = new HashSet<UUID>();
    var whole = new HashMap<UUID, Recipe>();
    menu.combos()
        .forEach((combo, parts) -> {
          if (!parts.stream().allMatch(p -> recipeByItem.containsKey(p.itemId()))) {
            unknown.add(combo);
            return;
          }
          var needed = new LinkedHashMap<UUID, Long>();
          long other = 0;
          var own = recipeByItem.get(combo);
          if (own != null) {
            own.lines().forEach(l -> needed.merge(l.stockItemId(), l.quantity(), Math::addExact));
            other = own.otherCost();
          }
          for (var part : parts) {
            var recipe = Objects.requireNonNull(recipeByItem.get(part.itemId()));
            for (var line : recipe.lines()) {
              needed.merge(
                  line.stockItemId(),
                  Math.multiplyExact(line.quantity(), part.quantity()),
                  Math::addExact);
            }
            other += recipe.otherCost() * part.quantity();
          }
          whole.put(
              combo,
              new Recipe(
                  combo,
                  Recipe.Target.ITEM,
                  needed.entrySet().stream()
                      .map(e -> new Recipe.Ingredient(e.getKey(), e.getValue()))
                      .toList(),
                  other));
        });
    unknown.forEach(recipeByItem::remove);
    recipeByItem.putAll(whole);
    return unknown;
  }

  private Map<UUID, PortionCost> portionCosts(UUID storeId, Period period) {
    return entries.portionCosts(storeId, period.from(), period.to()).stream()
        .collect(Collectors.toMap(PortionCost::itemId, Function.identity()));
  }

  private static @Nullable Long perPortion(@Nullable PortionCost cost, long other) {
    return cost == null ? null : costOf(cost, 1) + other;
  }

  private static long costOf(PortionCost cost, long portions) {
    return toVnd(Math.multiplyExact(cost.cost(), portions), cost.portions());
  }

  /** Trống khi còn một nguyên liệu chưa biết giá: thiếu một thứ thì con số thấp hơn thật. */
  private static @Nullable Long costNow(Recipe recipe, Map<UUID, Long> unitCosts) {
    List<Recipe.Ingredient> lines = recipe.lines();
    if (!lines.stream().allMatch(l -> unitCosts.containsKey(l.stockItemId()))) {
      return null;
    }
    long thousandths =
        lines.stream()
            .mapToLong(l ->
                Math.multiplyExact(
                    l.quantity(), Objects.requireNonNull(unitCosts.get(l.stockItemId()))))
            .sum();
    return toVnd(thousandths, 1) + recipe.otherCost();
  }

  /** Từ phần nghìn đồng ra đồng, làm tròn nửa lên. */
  static long toVnd(long thousandths, long shares) {
    long by = shares * 1000;
    return Math.floorDiv(thousandths + by / 2, by);
  }
}
