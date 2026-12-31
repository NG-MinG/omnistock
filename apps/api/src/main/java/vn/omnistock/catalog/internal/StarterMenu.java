package vn.omnistock.catalog.internal;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ShopStarted;

/** Thực đơn có sẵn của quán mở từ mẫu (docs/specs/PAR-4). */
@Component
@RequiredArgsConstructor
class StarterMenu {
  private final MenuService menu;

  @EventListener
  void fill(ShopStarted shop) {
    int position = 0;
    for (int i = 0; i < shop.groups().size(); i++) {
      var group = shop.groups().get(i);
      var category = UUID.randomUUID();
      menu.saveCategory(
          shop.setter(),
          category,
          new Menu.CategoryView(category, group.name(), i, true, null, null, false, null));
      for (var dish : group.dishes()) {
        var id = UUID.randomUUID();
        menu.saveItem(
            shop.setter(),
            id,
            new Menu.ItemView(
                id,
                category,
                dish.name(),
                null,
                dish.price(),
                position++,
                true,
                List.of(),
                null,
                goods(dish, shop.services()),
                null,
                List.of(),
                null,
                null));
      }
    }
  }

  private static Menu.@Nullable Goods goods(ShopStarted.Dish dish, boolean service) {
    return dish.unit() == null
        ? null
        : new Menu.Goods(dish.unit(), List.of(), null, service, List.of(), null);
  }
}
