package vn.omnistock.promotion.internal;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.PaidItem;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.promotion.internal.LoyaltyRules.Rate;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;

/**
 * Hàm duy nhất tính điểm của một bill, dùng chung cho đóng bill, số dự kiến, trả hàng và thử công
 * thức. Không đọc gì ngoài tham số. Quy tắc: docs/specs/CRM-6.
 */
final class PointFormula {
  /** Hàng rào chống gõ nhầm: sau khi nhân, không mặt hàng nào tích quá 30%. */
  static final int MOST_PERMILLE = 300;

  private static final int NO_BOOST = 10;
  private static final long WHOLE = 1000L * NO_BOOST;

  /** Mức của mặt hàng lấy từ đâu. */
  enum Basis {
    TIER,
    ITEM,
    CATEGORY
  }

  /** {@code tenths}: nhân bao nhiêu phần mười, 10 là không nhân. */
  record Line(
      UUID itemId,
      String name,
      long paid,
      int permille,
      Basis basis,
      int tenths,
      @Nullable String boostName) {
    /** Chưa làm tròn, tính bằng phần của {@link #WHOLE}. */
    private long parts() {
      return Math.multiplyExact(paid, Math.min((long) permille * tenths, MOST_PERMILLE * 10L));
    }

    /** Làm tròn xuống từng mặt hàng, chỉ để xem: cộng lại có thể ít hơn điểm của bill. */
    long points() {
      return parts() / WHOLE;
    }
  }

  /**
   * @param spent tiền mặt hàng khách thực trả
   * @param points sau mức tối thiểu và trần
   */
  record Result(long spent, boolean belowMinimum, boolean capped, long points) {}

  private PointFormula() {}

  /** {@code categories}: nhóm của từng mặt hàng. */
  static List<Line> lines(
      LoyaltyRules rules,
      Tier tier,
      Map<UUID, UUID> categories,
      UUID storeId,
      FormulaClock at,
      List<PaidItem> items) {
    var rates = rates(rules);
    var boost =
        rules.boosts().stream()
            .filter(b -> b.runs(storeId, at))
            .max(Comparator.comparingInt(Boost::tenths))
            .orElse(null);
    return items.stream()
        .filter(i -> i.paid() > 0)
        .map(i -> {
          var own = rates.get(i.itemId());
          var category = categories.get(i.itemId());
          var shared = category == null ? null : rates.get(category);
          var rate = own != null ? own : shared;
          int permille = rate == null ? tier.permille() : rate.permille();
          var basis = own != null ? Basis.ITEM : shared != null ? Basis.CATEGORY : Basis.TIER;
          return new Line(
              i.itemId(),
              i.name(),
              i.paid(),
              permille,
              basis,
              boost == null || permille == 0 ? NO_BOOST : boost.tenths(),
              boost == null || permille == 0 ? null : boost.name());
        })
        .toList();
  }

  private static Map<UUID, Rate> rates(LoyaltyRules rules) {
    return rules.rates().stream()
        .collect(
            Collectors.toMap(
                r -> r.itemId() != null ? r.itemId() : r.categoryId(), Function.identity()));
  }

  static Result result(List<Line> lines, long minBill, @Nullable Long maxPoints) {
    long spent = lines.stream().mapToLong(Line::paid).reduce(0, Math::addExact);
    if (spent < minBill) {
      return new Result(spent, true, false, 0);
    }
    long points = lines.stream().mapToLong(Line::parts).reduce(0, Math::addExact) / WHOLE;
    return maxPoints != null && points > maxPoints
        ? new Result(spent, false, true, maxPoints)
        : new Result(spent, false, false, points);
  }

  /** Mức cao nhất của {@code permille} khi nhân với {@code tenths}. */
  static boolean tooHigh(int permille, int tenths) {
    return (long) permille * tenths > MOST_PERMILLE * 10L;
  }
}
