package vn.omnistock.ordering;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Đơn hàng cho module khác. Nơi gọi đã kiểm quyền và cửa hàng; mọi lệnh ghi chạy trong transaction
 * của nơi gọi và giữ khóa đơn tới lúc commit.
 */
public interface Orders {
  /** Đơn đang bị khóa để thu hoặc hoàn tiền. {@code due} âm nghĩa là đã thu dư. */
  record Account(
      String label,
      boolean open,
      boolean awaitingReturn,
      long total,
      long due,
      boolean billPrinted,
      SalesChannel channel) {}

  /**
   * Một mặt hàng muốn gọi. Giá không có ở đây vì server tự lấy từ danh mục. {@code measured}: số
   * cân, trống với mặt hàng thường (docs/specs/CAT-12).
   */
  record RoundLine(
      UUID itemId,
      List<UUID> optionIds,
      int quantity,
      @Nullable Integer measured,
      @Nullable String note) {
    public RoundLine {
      optionIds = List.copyOf(optionIds);
    }

    public RoundLine(UUID itemId, List<UUID> optionIds, int quantity, @Nullable String note) {
      this(itemId, optionIds, quantity, null, note);
    }

    /** Vào mã băm để nhận ra lượt gửi lại, nên mặt hàng thường phải giữ nguyên dạng cũ. */
    @Override
    public String toString() {
      return "RoundLine[itemId=%s, optionIds=%s, quantity=%d, note=%s%s]"
          .formatted(
              itemId, optionIds, quantity, note, measured == null ? "" : ", measured=" + measured);
    }
  }

  /**
   * Một ngày kinh doanh. {@code sales} là số bán của các đơn đã hoàn tất: sau giảm giá, gồm phí
   * giao hàng. {@code refusedCancels} là tiền mặt hàng nhân viên đã hủy trước mà quản lý không đồng
   * ý.
   */
  record DaySales(
      long completedOrders,
      long openOrders,
      long sales,
      long discounted,
      long surcharges,
      long refunded,
      long cancelledItems,
      long cancelledAmount,
      long refusedCancels,
      List<HourSales> hours) {
    public DaySales {
      hours = List.copyOf(hours);
    }
  }

  /** Các đơn đóng trong một giờ đồng hồ Việt Nam; cộng mọi giờ thì bằng {@code sales} của ngày. */
  record HourSales(int hour, long orders, long sales) {}

  /**
   * @param orders số đơn người này gửi mặt hàng hoặc xin hủy mặt hàng
   * @param cancelledOrders số đơn trong đó có mặt hàng được duyệt hủy theo yêu cầu của người này
   */
  record CancelRate(UUID userId, long orders, long cancelledOrders) {}

  /**
   * Đơn khách đặt qua web, vừa được nhận làm.
   *
   * @param id cũng là mã của lượt mặt hàng duy nhất
   * @param channel đường khách vào trang, hoặc nơi khách nhắn tin (docs/specs/CHN-9)
   * @param unitPrices giá đã báo cho khách, theo thứ tự {@code lines}
   */
  record WebSale(
      UUID storeId,
      UUID id,
      SalesChannel channel,
      boolean delivery,
      String guest,
      long deliveryFee,
      List<RoundLine> lines,
      List<Long> unitPrices) {
    public WebSale {
      lines = List.copyOf(lines);
      unitPrices = List.copyOf(unitPrices);
    }
  }

  /** Tạo đơn. Mặt hàng vừa hết thì từ chối cả đơn. */
  void openWeb(CurrentUser user, WebSale sale);

  /** Còn phải thu ở từng đơn đang mở; đơn đã đóng thì không có trong kết quả. */
  Map<UUID, Long> openDues(Collection<UUID> orderIds);

  Map<UUID, SalesChannel> channels(Collection<UUID> orderIds);

  Map<UUID, String> labels(Collection<UUID> orderIds);

  /** Đơn thuộc cửa hàng nào; mã không có thật thì không có trong kết quả. */
  Map<UUID, UUID> stores(Collection<UUID> orderIds);

  /** Tên công trình của đơn giao theo báo giá; đơn khác không có trong kết quả. */
  Map<UUID, String> sites(Collection<UUID> orderIds);

  enum SaleState {
    OPEN,
    COMPLETED,
    /** Đã hủy. */
    GONE
  }

  /**
   * Một đơn, để lập hóa đơn.
   *
   * @param number số đơn trong ngày, không kèm tên khách
   * @param total khách phải trả; đơn đã đóng thì không đổi nữa
   * @param kept đang giữ của khách, sau khi trừ tiền đã hoàn
   */
  record Sale(
      UUID id,
      String title,
      int number,
      LocalDate day,
      SaleState state,
      @Nullable Instant closedAt,
      long total,
      long kept) {}

  /** Không khóa. */
  Map<UUID, Sale> sales(Collection<UUID> orderIds);

  /** Khóa đơn tới lúc commit. Đơn của cửa hàng khác thì từ chối. */
  Sale lockSale(UUID storeId, UUID orderId);

  record Sold(UUID orderId, LocalDate day, long total) {}

  /** Mọi đơn đã hoàn tất, mới nhất trước. Không bỏ sót đơn nào: docs/specs/EIN-1, quy tắc 7. */
  List<Sold> soldBetween(UUID storeId, Period period);

  void requireInStore(UUID storeId, UUID orderId);

  Account lockAccount(UUID storeId, UUID orderId);

  /** Khách đã nhận hết và đã trả đủ thì đóng. Đơn đã đóng thì không đổi gì. */
  void handOver(CurrentUser user, UUID orderId);

  void recordPayment(CurrentUser user, UUID orderId, long amount);

  /**
   * Hoàn tiền không kèm hàng trả.
   *
   * @return tổng đã hoàn mà không có hàng của đơn; 0 nếu đơn chưa đóng
   */
  long recordRefund(CurrentUser user, UUID orderId, UUID refundId, long amount);

  DaySales salesOn(UUID storeId, LocalDate day);

  /** Tính trên các đơn từ ngày kinh doanh {@code from}. */
  List<CancelRate> cancelRates(UUID storeId, LocalDate from);
}
