package vn.omnistock.tenancy;

import java.util.List;
import java.util.UUID;

/**
 * Cửa hàng vừa tạo từ mẫu của đại lý, chưa có chủ và chưa có gì (docs/specs/PAR-4). Bên nghe chạy
 * trong chính transaction tạo cửa hàng: một phần hỏng thì không có cửa hàng nào.
 *
 * @param setter người của đại lý, chỉ có quyền chủ trong transaction này để đi qua đúng đường lưu
 *     hàng, ngăn tiền như người thường
 */
public record ShopStarted(CurrentUser setter, UUID storeId, List<Group> groups) {
  public record Group(String name, List<Product> items) {}

  public record Product(String name, long price, String unit) {}
}
