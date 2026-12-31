package vn.omnistock.ordering.internal;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Các hàng trong đơn cần ghi serial, theo thứ tự bán. Rỗng: đơn không có hàng nào cần. */
record OrderWarranties(List<TrackedItem> items) {
  /**
   * @param months 0 là ghi serial nhưng không bảo hành
   */
  record TrackedItem(
      UUID itemId, String name, int months, int quantity, List<SerialView> serials) {}

  /**
   * @param validUntil ngày cuối còn bảo hành; trống là không bảo hành
   * @param removable người đang xem bỏ được số này
   * @param returning máy này đang nằm trong một phiếu trả chờ duyệt
   */
  record SerialView(
      UUID id,
      String serial,
      @Nullable LocalDate validUntil,
      boolean removable,
      boolean returning) {}
}
