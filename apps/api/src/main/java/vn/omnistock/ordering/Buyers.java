package vn.omnistock.ordering;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Khách mà thu ngân chọn trước khi lập đơn ở quầy. Module giữ hồ sơ khách cài đặt, vì module đó đã
 * phụ thuộc vào đơn.
 */
public interface Buyers {
  /** Nhóm giá của khách, trống là giá thường. Khách không có hoặc đã xóa thì từ chối. */
  Optional<UUID> priceGroup(UUID customerId);

  /** Khách đã xóa hồ sơ thì không có trong kết quả. */
  Map<UUID, String> names(Collection<UUID> customerIds);
}
