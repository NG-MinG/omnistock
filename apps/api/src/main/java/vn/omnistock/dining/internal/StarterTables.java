package vn.omnistock.dining.internal;

import java.util.HashMap;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ShopStarted;

/** Bàn có sẵn của quán mở từ mẫu; số chạy liên tục qua các khu (docs/specs/PAR-4, quy tắc 5). */
@Component
@RequiredArgsConstructor
class StarterTables {
  private final DiningService dining;

  @EventListener
  void fill(ShopStarted shop) {
    var last = new HashMap<String, Integer>();
    int position = 0;
    for (var area : shop.areas()) {
      for (int i = 0; i < area.count(); i++) {
        int number = last.merge(area.called().toLowerCase(Locale.ROOT), 1, Integer::sum);
        var id = UUID.randomUUID();
        var name = area.called() + " " + number;
        dining.saveTable(
            shop.setter(),
            shop.storeId(),
            id,
            new TableView(id, area.name(), name, position++, true, null, null, null, null));
      }
    }
  }
}
