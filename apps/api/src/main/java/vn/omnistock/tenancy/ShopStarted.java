package vn.omnistock.tenancy;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Quán vừa tạo từ mẫu của đại lý, chưa có chủ và chưa có gì (docs/specs/PAR-4). Bên nghe chạy trong
 * chính transaction tạo quán: một phần hỏng thì không có quán nào.
 *
 * @param setter người của đại lý, chỉ có quyền chủ trong transaction này để đi qua đúng đường lưu
 *     món, bàn, ngăn tiền như người thường
 * @param services dòng có đơn vị là dịch vụ, không phải hàng có tồn
 */
public record ShopStarted(
    CurrentUser setter, UUID storeId, boolean services, List<Group> groups, List<Area> areas) {
  public record Group(String name, List<Dish> dishes) {}

  /** {@code unit} trống là món nấu. */
  public record Dish(String name, long price, @Nullable String unit) {}

  /** {@code called}: "Bàn", "Phòng"; số chạy liên tục qua các khu cùng cách gọi. */
  public record Area(String name, String called, int count) {}
}
