package vn.omnistock.promotion.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.promotion.internal.PointEntry.PointKind;
import vn.omnistock.promotion.internal.PointFormula.Basis;
import vn.omnistock.promotion.internal.Voucher.VoucherSpec;

final class PromotionViews {
  private PromotionViews() {}

  /** {@code WAITING}: đang trong đợt nhưng chưa tới khung giờ hay thứ được nhân. */
  enum BoostState {
    UPCOMING,
    WAITING,
    RUNNING,
    ENDED
  }

  record BoostView(Boost boost, BoostState state) {}

  record RateView(@Nullable UUID itemId, @Nullable UUID categoryId, String name, int permille) {}

  /**
   * @param windowDays xét hạng theo tiền mua trong bao nhiêu ngày
   * @param outstanding điểm mọi khách đang giữ, cũng là số tiền cửa hàng còn có thể phải giảm
   */
  record ProgramView(
      boolean enabled,
      int months,
      int windowDays,
      List<Tier> tiers,
      List<RateView> rates,
      List<BoostView> boosts,
      PointLimits limits,
      long outstanding,
      long members,
      @Nullable Integer version) {}

  /**
   * @param points làm tròn xuống từng mặt hàng, chỉ để xem
   * @param tenths nhân bao nhiêu phần mười; 10 là không nhân
   */
  record FormulaLine(
      UUID itemId,
      String name,
      long paid,
      int permille,
      Basis basis,
      int tenths,
      @Nullable String boostName,
      long points) {}

  /** Điểm của một bill và vì sao. {@code capped}: đã chạm trần mỗi bill. */
  record FormulaResult(
      List<FormulaLine> lines,
      long spent,
      long minBill,
      boolean belowMinimum,
      boolean capped,
      long points) {}

  /**
   * @param points còn dùng được; âm khi điểm bị thu lại đã tiêu mất
   * @param expiring trong đó sắp hết hạn trong 30 ngày
   * @param spent tiền mặt hàng 365 ngày gần nhất
   * @param next hạng kế tiếp; trống khi đã ở hạng cao nhất
   */
  record Standing(long points, long expiring, long spent, Tier tier, @Nullable Tier next) {}

  record MemberLedger(boolean enabled, Standing standing, List<PointEntryView> entries) {}

  /** {@code explained}: xem được từng mặt hàng được bao nhiêu điểm. */
  record PointEntryView(
      long id,
      PointKind kind,
      long points,
      @Nullable LocalDate expiresOn,
      @Nullable UUID orderId,
      @Nullable String orderLabel,
      @Nullable String store,
      @Nullable String note,
      String actor,
      boolean explained,
      Instant at) {}

  /**
   * @param overdue có nợ quá hạn nên chưa dùng được điểm
   * @param earning sẽ tích bao nhiêu nếu đóng bill lúc này
   * @param leastUse mỗi lần dùng ít nhất bấy nhiêu điểm
   * @param mostUse điểm trả được nhiều nhất bấy nhiêu trên bill này, chưa xét khách có bao nhiêu
   * @param earned đã tích từ bill này, trừ phần bị thu lại; trống khi bill còn mở
   */
  record BillMemberView(
      UUID customerId,
      String name,
      @Nullable String phone,
      boolean overdue,
      Standing standing,
      long earning,
      long leastUse,
      long mostUse,
      @Nullable Long earned) {}

  /** {@code enabled}: cửa hàng đang tích điểm. */
  record BillLoyalty(boolean enabled, @Nullable BillMemberView member) {}

  /** {@code WAITING}: đang trong đợt nhưng chưa tới khung giờ hay thứ được dùng. */
  enum VoucherState {
    UPCOMING,
    WAITING,
    RUNNING,
    USED_UP,
    ENDED,
    STOPPED
  }

  /** {@code discounted}: các bill đã đóng được giảm tổng cộng bao nhiêu. */
  record VoucherView(UUID id, VoucherSpec spec, VoucherState state, long uses, long discounted) {}

  record VoucherUseView(
      UUID id,
      UUID orderId,
      String orderLabel,
      String store,
      @Nullable String customer,
      String usedBy,
      Instant usedAt,
      @Nullable Long value,
      boolean released) {}
}
