package vn.omnistock.stock.internal;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Hao hụt theo người lập phiếu. Quy tắc: docs/specs/INV-6. */
final class LossViews {
  enum StandoutReason {
    /** So với trung vị của những người khác cùng khai. */
    ABOVE_OTHERS,
    /** So với kỳ liền trước của chính người đó. */
    ABOVE_BEFORE
  }

  /**
   * Giá vốn ước tính. {@code amount} trống khi không dòng nào biết giá; {@code unpriced}: còn dòng
   * chưa biết giá nên số thật cao hơn.
   */
  record LossAmount(@Nullable Long amount, boolean unpriced) {
    static final LossAmount NONE = new LossAmount(0L, false);
  }

  /** Vì sao cần xem lại: gấp {@code times} lần mức {@code usual}. */
  record Standout(StandoutReason reason, long usual, long times) {}

  record LostItem(
      UUID stockItemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      long quantity,
      LossAmount cost) {}

  /**
   * @param withoutPhoto số phiếu đáng lẽ chụp được mà không có ảnh
   * @param before cùng số ngày, ngay trước kỳ đang xem
   */
  record PersonLoss(
      UUID userId,
      String name,
      long slips,
      long withoutPhoto,
      LossAmount cost,
      LossAmount before,
      @Nullable Standout standout,
      List<LostItem> items) {}

  /**
   * @param declared khai trên phiếu xuất
   * @param shortage kiểm kê thấy thiếu, không gán cho ai
   * @param returned món nấu rồi hủy, hàng khách trả bị hỏng
   */
  record StockLossReport(
      LossAmount declared, LossAmount shortage, LossAmount returned, List<PersonLoss> people) {}

  private LossViews() {}
}
