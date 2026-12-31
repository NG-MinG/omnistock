package vn.omnistock.ordering;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Đơn đã bán trên sàn, nhập từ file (docs/specs/CHN-7). Nơi gọi đã kiểm quyền và cửa hàng; chạy
 * trong transaction của nơi gọi.
 */
public interface MarketOrders {
  /**
   * @param quote theo giá kênh lúc này, để so về sau
   * @param unitPrice giá sàn đã chốt với khách
   */
  record Line(Quote quote, int quantity, long unitPrice) {}

  /**
   * @param code mã đơn trên sàn
   * @param voucher voucher của shop cho cả đơn, 0 là không có
   */
  record Sale(
      UUID storeId,
      UUID id,
      SalesChannel channel,
      String code,
      UUID importId,
      Instant orderedAt,
      List<Line> lines,
      long voucher) {
    public Sale {
      lines = List.copyOf(lines);
    }
  }

  /** {@code returned}: đã trả lại hết tiền. */
  record Known(UUID orderId, UUID storeId, String label, boolean returned) {}

  /** Tạo đơn quầy còn mở và trừ kho. Mã đơn đã dùng thì từ chối. Trả tên đơn. */
  String open(CurrentUser user, Sale sale);

  /** Theo mã đơn trên sàn; đơn đã hủy thì coi như chưa có. Gồm đơn của mọi cửa hàng. */
  Map<String, Known> known(SalesChannel channel, Collection<String> codes);
}
