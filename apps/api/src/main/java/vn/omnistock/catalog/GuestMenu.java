package vn.omnistock.catalog;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Danh sách hàng trả cho người không đăng nhập: chỉ những gì in được lên giấy. {@code tenantId} để
 * dựng đường dẫn ảnh; nó đã nằm sẵn trong đường dẫn khách vừa mở.
 */
public record GuestMenu(
    UUID tenantId, List<GuestCategory> categories, List<GuestOptionGroup> optionGroups) {
  /** {@code hours}: giờ bán để hiện cho khách, trống là bán cả ngày. */
  public record GuestCategory(
      UUID id, String name, @Nullable String hours, boolean serving, List<GuestItem> items) {}

  /**
   * {@code service}: dịch vụ, không có tồn. {@code schedule}: tên lịch đang đổi giá, khi đó {@code
   * usualPrice} là giá lúc bình thường.
   */
  public record GuestItem(
      UUID id,
      String name,
      @Nullable String description,
      long price,
      @Nullable Long usualPrice,
      @Nullable String schedule,
      boolean soldOut,
      List<UUID> optionGroupIds,
      List<String> parts,
      boolean service,
      @Nullable UUID photoId) {
    public GuestItem outOfStock() {
      return new GuestItem(
          id,
          name,
          description,
          price,
          usualPrice,
          schedule,
          true,
          optionGroupIds,
          parts,
          service,
          photoId);
    }
  }

  public record GuestOptionGroup(
      UUID id, String name, int minSelect, int maxSelect, List<GuestOption> options) {}

  public record GuestOption(UUID id, String name, long price, boolean soldOut) {}
}
