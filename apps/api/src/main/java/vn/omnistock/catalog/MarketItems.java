package vn.omnistock.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MenuQuotes.Quote;

/** Mặt hàng trên sàn là hàng nào trong danh sách hàng, và bán được không (docs/specs/CHN-7). */
public interface MarketItems {
  /** Như ghi trong file của sàn. Phải có mã hoặc tên. */
  record Listing(@Nullable String sku, @Nullable String name, @Nullable String variant) {}

  /**
   * @param code khóa để ghép, cùng một mặt hàng thì luôn như nhau
   * @param itemId trống là chưa ghép
   * @param pieces một phần trên sàn là bao nhiêu phần của hàng này
   * @param version có khi đã ghép tay; trống là nhận ra nhờ mã vạch, hoặc chưa ghép
   */
  record Match(
      String code, String label, @Nullable UUID itemId, int pieces, @Nullable Integer version) {}

  record Mapped(
      String code, String label, UUID itemId, int pieces, String itemName, boolean active) {}

  /**
   * Đúng một trong {@code quote}, {@code problem} có giá trị. {@code quote} theo giá kênh lúc này.
   */
  record Offer(String name, @Nullable Quote quote, @Nullable String problem) {}

  /** Theo mã đã ghép, rồi tới mã vạch trùng đúng mã của sàn. Không đoán theo tên. */
  Map<Listing, Match> match(SalesChannel channel, Collection<Listing> listings);

  /** Ghép SKU sàn đang lưu của tenant; nơi gọi tự kiểm quyền theo cửa hàng. */
  List<Mapped> mappings(SalesChannel channel);

  /**
   * Hàng đã bán trên sàn rồi nên không xét hết hàng, thiếu tồn; chỉ xét ngừng bán, tắt ở kênh và
   * những loại hàng chưa ghi từ file được. Nơi gọi tự kiểm quyền vào cửa hàng.
   */
  Map<UUID, Offer> offers(UUID storeId, SalesChannel channel, Set<UUID> itemIds);

  /** Sàn chưa đọc được file thì từ chối. */
  static List<SalesChannel> channels() {
    return List.of(SalesChannel.SHOPEE, SalesChannel.TIKTOK_SHOP);
  }
}
