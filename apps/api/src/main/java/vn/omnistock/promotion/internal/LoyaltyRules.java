package vn.omnistock.promotion.internal;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Trọn bộ công thức tích điểm của một cửa hàng (docs/specs/CRM-6). Mức tích viết bằng phần nghìn:
 * 15 là 1,5%.
 *
 * @param months điểm dùng được bao lâu kể từ lúc tích
 * @param tiers xếp từ thấp lên cao, hạng đầu từ 0 đồng
 */
record LoyaltyRules(
    boolean enabled,
    int months,
    List<Tier> tiers,
    List<Rate> rates,
    List<Boost> boosts,
    PointLimits limits) {
  /** Mua từ {@code minSpent} trong số ngày xét hạng thì tích {@code permille} phần nghìn. */
  record Tier(String name, long minSpent, int permille) {}

  /** Mức riêng của đúng một mặt hàng hoặc một nhóm, áp cho mọi hạng; 0 là không tích. */
  record Rate(@Nullable UUID itemId, @Nullable UUID categoryId, int permille) {
    String key() {
      return (itemId == null ? "nhóm " : "hàng ") + (itemId == null ? categoryId : itemId);
    }
  }

  /**
   * @param tenths nhân bao nhiêu, tính bằng phần mười: 15 là 1,5 lần
   * @param endsOn ngày cuối còn nhân
   * @param from trống cùng {@code to}: cả ngày; {@code to} sớm hơn là qua đêm
   * @param days 1 là thứ Hai
   * @param storeIds rỗng: mọi cửa hàng
   */
  record Boost(
      String name,
      int tenths,
      LocalDate startsOn,
      LocalDate endsOn,
      @Nullable String from,
      @Nullable String to,
      List<Integer> days,
      List<UUID> storeIds) {
    UseHours hours() {
      return new UseHours(
          from == null ? null : LocalTime.parse(from),
          to == null ? null : LocalTime.parse(to),
          days);
    }

    boolean runs(UUID storeId, FormulaClock at) {
      var day = hours().dayOf(at.clock(), at.businessDay());
      return (storeIds.isEmpty() || storeIds.contains(storeId))
          && !day.isBefore(startsOn)
          && !day.isAfter(endsOn)
          && hours().contains(at.clock(), at.businessDay());
    }
  }

  /**
   * @param minBill tiền mặt hàng của bill phải từ mức này mới tích
   * @param maxPoints nhiều nhất bao nhiêu điểm mỗi bill; trống là không có trần
   * @param minUse mỗi lần dùng ít nhất bấy nhiêu điểm
   * @param maxUsePercent điểm trả nhiều nhất bấy nhiêu phần trăm tiền mặt hàng
   */
  record PointLimits(long minBill, @Nullable Long maxPoints, long minUse, int maxUsePercent) {
    static final PointLimits NONE = new PointLimits(0, null, 1000, 100);
  }

  static final LoyaltyRules OFF =
      new LoyaltyRules(
          false,
          12,
          List.of(
              new Tier("Thành viên", 0, 10),
              new Tier("Bạc", 3_000_000, 30),
              new Tier("Vàng", 10_000_000, 50)),
          List.of(),
          List.of(),
          PointLimits.NONE);

  LoyaltyRules {
    tiers = List.copyOf(tiers);
    rates = List.copyOf(rates);
    boosts = List.copyOf(boosts);
  }

  Tier tierOf(long spent) {
    return tiers.stream()
        .filter(t -> t.minSpent() <= spent)
        .reduce((_, higher) -> higher)
        .orElse(tiers.getFirst());
  }
}
