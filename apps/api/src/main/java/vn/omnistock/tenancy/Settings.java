package vn.omnistock.tenancy;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

/** Cho module khác hỏi mức cửa hàng đang đặt mà không đọc bảng của tenancy. */
public interface Settings {
  /** Mức riêng của cửa hàng, không có thì của cả cửa hàng, không có nữa thì mặc định. */
  InForce at(UUID storeId);

  /** Cho việc không thuộc cửa hàng nào, như khách và điểm. */
  InForce ofShop();

  /** Các mức có hiệu lực, chụp một lần để cả thao tác dùng cùng một bộ số. */
  record InForce(Map<Setting, Long> own) {
    public static final InForce STANDARD = new InForce(Map.of());

    public InForce {
      own = Map.copyOf(own);
    }

    public long amount(Setting setting) {
      return own.getOrDefault(setting, setting.standard());
    }

    public int count(Setting setting) {
      return Math.toIntExact(amount(setting));
    }

    public boolean on(Setting setting) {
      return amount(setting) != 0;
    }

    public Duration time(Setting setting) {
      long value = amount(setting);
      return switch (setting.unit()) {
        case MINUTES -> Duration.ofMinutes(value);
        case HOURS -> Duration.ofHours(value);
        case DAYS -> Duration.ofDays(value);
        default -> throw new IllegalArgumentException(setting + " không phải thời gian");
      };
    }
  }
}
