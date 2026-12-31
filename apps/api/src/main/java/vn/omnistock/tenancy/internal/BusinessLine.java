package vn.omnistock.tenancy.internal;

import java.util.Set;
import lombok.Getter;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.internal.Tenant.Trade;

/** Ngành cụ thể (docs/specs/TEN-8). Chỉ đổi cách hiện, không đổi quyền hay dữ liệu. */
@Getter
enum BusinessLine {
  EATERY(Trade.FOOD),
  CAFE(Trade.FOOD, Setting.SHOW_BOOKINGS),
  KARAOKE(Trade.FOOD, Setting.SHOW_CHANNELS, Setting.SHOW_WEB_ORDERS),
  GROCERY(Trade.RETAIL, Setting.SHOW_CHANNELS, Setting.SHOW_WEB_ORDERS),
  FASHION(Trade.RETAIL),
  COSMETICS(Trade.RETAIL),
  ELECTRONICS(Trade.RETAIL, Setting.SHOW_QUOTES),
  MATERIALS(
      Trade.RETAIL,
      Setting.SHOW_QUOTES,
      Setting.SHOW_CHANNELS,
      Setting.SHOW_WEB_ORDERS,
      Setting.SHOW_OFFERS),
  SERVICES(Trade.RETAIL, Setting.SHOW_APPOINTMENTS, Setting.SHOW_CHANNELS, Setting.SHOW_WEB_ORDERS),
  OTHER(Trade.RETAIL),
  MIXED(Trade.BOTH);

  static final String MISFIT = "ngành cụ thể không thuộc nhóm đã chọn";

  private final Trade trade;

  /** Công tắc ngược với mức chung khi chủ chưa tự đặt. */
  private final Set<Setting> flipped;

  BusinessLine(Trade trade, Setting... flipped) {
    this.trade = trade;
    this.flipped = Set.of(flipped);
  }

  static @Nullable BusinessLine of(@Nullable String name) {
    return name == null ? null : valueOf(name);
  }

  static long standard(@Nullable BusinessLine line, Setting setting) {
    return line != null && line.flipped.contains(setting)
        ? 1 - setting.standard()
        : setting.standard();
  }
}
