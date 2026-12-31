package vn.omnistock.stock;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Hao hụt của kho cho module khác. Nơi gọi đã kiểm quyền và cửa hàng. */
public interface StockLosses {
  /**
   * @param lost hàng hỏng, mất theo phiếu, cộng phần đếm thiếu, trừ phần đếm thừa; theo đơn vị của
   *     vật tư
   * @param sold lượng đã dùng cho mặt hàng bán
   * @param portions số phần mặt hàng đã bán có dùng vật tư này
   * @param people người lập và người duyệt các phiếu đó, không trùng
   */
  record Loss(UUID stockItemId, long lost, long sold, long portions, List<UUID> people) {
    public Loss {
      people = List.copyOf(people);
    }
  }

  record Named(String name, String unit) {}

  /** Tính từ ngày kinh doanh {@code from}; vật tư không mất gì thì không có trong kết quả. */
  List<Loss> since(UUID storeId, Collection<UUID> stockItemIds, LocalDate from);

  Map<UUID, Named> names(Collection<UUID> stockItemIds);
}
