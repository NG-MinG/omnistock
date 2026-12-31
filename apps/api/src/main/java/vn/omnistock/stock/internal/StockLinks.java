package vn.omnistock.stock.internal;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
import vn.omnistock.catalog.GoodsSaved;
import vn.omnistock.catalog.GoodsSaved.Goods;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.internal.Recipe.Ingredient;
import vn.omnistock.stock.internal.StockItem.StockItemView;

/**
 * Hàng hóa vừa tạo có ngay mục kho cùng mã, bán một trừ một. Định lượng đã có thì giữ nguyên. Nhật
 * ký do bên danh mục ghi.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockLinks {
  private final StockItemRepository items;
  private final RecipeRepository recipes;

  @EventListener
  public void on(GoodsSaved event) {
    var all = event.goods();
    var recipeById =
        recipes
            .findAllById(
                all.stream()
                    .flatMap(
                        g -> Stream.concat(Stream.of(g.itemId()), Stream.ofNullable(g.packOf())))
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(Recipe::id, Function.identity()));
    var itemById =
        items.findAllById(all.stream().map(Goods::itemId).toList()).stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));

    var changed = new ArrayList<StockItem>();
    var linked = new ArrayList<Recipe>();
    for (var goods : all) {
      var own = itemById.get(goods.itemId());
      if (own != null) {
        own.follow(goods.name(), goods.photoId());
        changed.add(own);
      }
      if (recipeById.containsKey(goods.itemId())) {
        continue;
      }
      var packOf = goods.packOf();
      if (packOf == null && own == null) {
        changed.add(
            new StockItem(
                new StockItemView(
                    goods.itemId(),
                    goods.name(),
                    goods.unit(),
                    0,
                    true,
                    goods.photoId(),
                    false,
                    null)));
      }
      linked.add(
          new Recipe(
              goods.itemId(),
              Recipe.Target.ITEM,
              packOf == null
                  ? List.of(new Ingredient(goods.itemId(), goods.stockPerUnit()))
                  : times(recipeById.get(packOf), goods.packSize()),
              0));
    }
    requireFreeNames(changed);
    // Định lượng có khóa ngoại tới mục kho.
    items.saveAllAndFlush(changed);
    recipes.saveAll(linked);
  }

  private static List<Ingredient> times(@Nullable Recipe single, int size) {
    return single == null
        ? List.of()
        : single.lines().stream()
            .map(l -> new Ingredient(l.stockItemId(), Math.multiplyExact(l.quantity(), size)))
            .toList();
  }

  private void requireFreeNames(List<StockItem> wanted) {
    if (wanted.isEmpty()) {
      return;
    }
    Map<String, UUID> idByName =
        wanted.stream()
            .filter(StockItem::active)
            .collect(Collectors.toMap(i -> lower(i.name()), StockItem::id, (a, b) -> a));
    items.findActiveByLowerNames(idByName.keySet()).stream()
        .filter(i -> !i.id().equals(idByName.get(lower(i.name()))))
        .findFirst()
        .ifPresent(i -> {
          throw BusinessException.conflict("NAME_TAKEN", "Trong kho đã có mục tên " + i.name());
        });
  }

  private static String lower(String name) {
    return name.toLowerCase(Locale.ROOT);
  }
}
