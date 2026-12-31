package vn.omnistock.catalog.internal;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ShopStarted;

/** Danh mục hàng có sẵn của cửa hàng mở từ mẫu (docs/specs/PAR-4). */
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
          new Menu.CategoryView(category, group.name(), i, true, null, null));
      for (var item : group.items()) {
        var id = UUID.randomUUID();
        menu.saveItem(
            shop.setter(),
            id,
            new Menu.ItemView(
                id,
                category,
                item.name(),
                null,
                item.price(),
                position++,
                true,
                List.of(),
                null,
                new Menu.Goods(item.unit(), List.of(), null, false, List.of(), null),
                null,
                List.of(),
                null,
                null));
      }
    }
  }
}
