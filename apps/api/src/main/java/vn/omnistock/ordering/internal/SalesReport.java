package vn.omnistock.ordering.internal;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.SalesChannel;

/**
 * Chỉ tính đơn đã hoàn tất. {@code sales} là tiền sau giảm giá, gồm phí dịch vụ, phụ thu bàn và
 * tiền giờ, chưa trừ hoàn tiền; cộng theo ngày, giờ, loại đơn, kênh hay người đều ra {@code
 * totals.sales}.
 */
record SalesReport(
    Totals totals,
    Previous previous,
    Guests guests,
    List<DayRow> days,
    List<HourRow> hours,
    List<KindRow> kinds,
    List<ChannelRow> channels,
    List<StaffRow> staff,
    List<PriceGroupRow> priceGroups,
    List<ServiceWork.WorkerRow> workers,
    List<BuffetRow> buffets,
    List<ItemRow> items) {

  /**
   * Món hủy tính trên mọi đơn trong kỳ, như màn Trong ngày.
   *
   * @param services tiền dịch vụ khách thực trả, sau giảm giá, chưa trừ hoàn tiền
   * @param goods tiền hàng hóa và món, tính như trên; {@code services + goods} cộng các khoản phí
   *     thì bằng {@code sales}
   */
  record Totals(
      long orders,
      long sales,
      long services,
      long goods,
      long discounted,
      long serviceFees,
      long surcharges,
      long timeCharges,
      long refunded,
      long cancelledItems,
      long cancelledAmount,
      long wastedAmount) {}

  /**
   * Khoảng liền trước, cùng số ngày.
   *
   * @param partial kỳ đang xem chưa hết, nên kỳ trước chỉ tính tới cùng thời điểm
   */
  record Previous(LocalDate from, LocalDate to, boolean partial, long orders, long sales) {}

  /**
   * Khách ngồi tại bàn (docs/specs/DIN-7).
   *
   * @param tables số bàn có đơn hoàn tất
   * @param counted số bàn trong đó đã ghi số khách; {@code guests} và {@code sales} chỉ tính các
   *     bàn này
   */
  record Guests(long tables, long counted, long guests, long sales) {}

  record DayRow(LocalDate date, long orders, long sales) {}

  /** Giờ đồng hồ Việt Nam lúc đóng đơn. */
  record HourRow(int hour, long orders, long sales) {}

  record KindRow(OrderKind kind, long orders, long sales) {}

  record ChannelRow(SalesChannel channel, long orders, long sales) {}

  /** Người mở đơn. */
  record StaffRow(UUID userId, String name, long orders, long sales) {}

  /**
   * {@code saved}: tiền bớt nhờ giá nhóm, theo nhóm và người lập đơn (docs/specs/CAT-11). Đã trừ
   * phần của hàng trả trong kỳ, nên âm được khi hàng bán từ kỳ trước.
   */
  record PriceGroupRow(String group, UUID userId, String name, long orders, long saved) {}

  /**
   * Vé buffet theo loại (docs/specs/DIN-9). {@code amount} theo giá lúc bán, trước khi giảm giá cả
   * đơn; {@code dishes}: số phần món theo vé đã gọi.
   */
  record BuffetRow(UUID planId, String name, long tickets, long amount, long dishes) {}

  /**
   * @param name tên lúc bán gần nhất
   * @param amount theo giá lúc bán, trước khi giảm giá cả đơn; không gồm món tặng
   * @param measure trống với món thường; có thì {@code quantity} là số lần cân, {@code measured} là
   *     tổng số cân đã bán, {@code giftMeasured} là phần tặng
   */
  record ItemRow(
      UUID itemId,
      String name,
      long quantity,
      long amount,
      long gifts,
      long giftAmount,
      long measured,
      long giftMeasured,
      @Nullable Measure measure) {}
}
