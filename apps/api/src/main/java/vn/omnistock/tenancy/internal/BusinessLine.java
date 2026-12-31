package vn.omnistock.tenancy.internal;

import java.util.Set;
import lombok.Getter;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Setting;

/** Ngành cụ thể (docs/specs/TEN-8). Chỉ đổi cách hiện, không đổi quyền hay dữ liệu. */
@Getter
enum BusinessLine {
  GROCERY(Setting.SHOW_CHANNELS, Setting.SHOW_WEB_ORDERS),
  FASHION,
  COSMETICS,
  ELECTRONICS(Setting.SHOW_QUOTES),
  MATERIALS(
      Setting.SHOW_QUOTES, Setting.SHOW_CHANNELS, Setting.SHOW_WEB_ORDERS, Setting.SHOW_OFFERS),
  OTHER;

  /** Công tắc ngược với mức chung khi chủ chưa tự đặt. */
  private final Set<Setting> flipped;

  BusinessLine(Setting... flipped) {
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
