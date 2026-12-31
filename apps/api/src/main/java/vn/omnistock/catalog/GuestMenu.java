package vn.omnistock.catalog;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Thực đơn trả cho người không đăng nhập: chỉ những gì in được lên giấy. {@code tenantId} để dựng
 * đường dẫn ảnh; nó đã nằm sẵn trong mã QR khách vừa quét.
 */
public record GuestMenu(
    UUID tenantId,
    List<GuestCategory> categories,
    List<GuestOptionGroup> optionGroups,
    List<GuestBuffet> buffets) {
  /** Loại vé đang bán, chỉ để xem: khách không tự mua vé (docs/specs/DIN-9). */
  public record GuestBuffet(
      UUID id, String name, @Nullable Integer minutes, List<GuestTicket> tickets) {}

  public record GuestTicket(String name, long price) {}

  public GuestMenu withoutBuffets() {
    return new GuestMenu(tenantId, categories, optionGroups, List.of());
  }

  /**
   * {@code hours}: giờ bán để hiện cho khách, trống là bán cả ngày. {@code ticketOnly}: chỉ gọi
   * được ở bàn có vé kèm nhóm này.
   */
  public record GuestCategory(
      UUID id,
      String name,
      @Nullable String hours,
      boolean serving,
      boolean ticketOnly,
      List<GuestItem> items) {}

  /**
   * {@code goods}: bán nguyên món, không qua bếp. {@code schedule}: tên lịch đang đổi giá, khi đó
   * {@code usualPrice} là giá lúc bình thường.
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
      boolean goods,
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
          goods,
          photoId);
    }
  }

  public record GuestOptionGroup(
      UUID id, String name, int minSelect, int maxSelect, List<GuestOption> options) {}

  public record GuestOption(UUID id, String name, long price, boolean soldOut) {}
}
