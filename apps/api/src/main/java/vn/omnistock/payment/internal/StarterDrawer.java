package vn.omnistock.payment.internal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import vn.omnistock.payment.internal.CashDrawer.DrawerView;
import vn.omnistock.tenancy.ShopStarted;

/** Cửa hàng mở từ mẫu có sẵn một ngăn tiền (docs/specs/PAR-4, quy tắc 6). */
@Component
@RequiredArgsConstructor
class StarterDrawer {
  private final ShiftService shifts;

  @EventListener
  void fill(ShopStarted shop) {
    var id = UUID.randomUUID();
    shifts.saveDrawer(shop.setter(), shop.storeId(), id, new DrawerView(id, "Quầy", true, null));
  }
}
