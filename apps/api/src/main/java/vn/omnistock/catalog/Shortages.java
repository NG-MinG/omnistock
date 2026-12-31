package vn.omnistock.catalog;

import java.util.Set;
import java.util.UUID;

/**
 * Mặt hàng và tùy chọn không còn đủ hàng cho một phần. Module kho trả lời, vì danh mục không biết
 * tồn (docs/specs/INV-9). Chạy trong transaction của nơi gọi.
 */
public interface Shortages {
  /** Rỗng khi cửa hàng không bật việc này. */
  Set<UUID> at(UUID storeId);
}
