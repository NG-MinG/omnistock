package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.TimePricing.Rate;
import vn.omnistock.dining.internal.TableCall.CallKind;
import vn.omnistock.ordering.GuestOrder;
import vn.omnistock.ordering.Orders;

/**
 * Bàn dưới mắt một điện thoại.
 *
 * @param training quán tập huấn, món gọi ở đây không có thật
 * @param open bàn đang có khách, nên gọi được nhân viên
 * @param confirmed nhân viên đã nhận điện thoại này; chỉ khi đó mới có {@code order}
 * @param ordering quán có nhận gọi món từ điện thoại; không thì khách chỉ xem
 * @param direct điện thoại đã được nhận thì lượt sau vào thẳng bếp; không thì lượt nào cũng chờ
 * @param servicePercent phí dịch vụ trên tiền món, khách phải thấy trước khi gọi; 0 là không thu
 * @param surcharge phụ thu của bàn, khách cũng phải thấy trước khi gọi; 0 là không thu
 * @param hourlyRate giá một giờ đang áp ở bàn, khách phải thấy trước; 0 là không tính giờ
 * @param minuteStep làm tròn lên theo số phút này
 * @param nextRate lúc giá giờ đổi kế tiếp trong nửa ngày tới, và giá từ lúc đó
 * @param clocks giờ đã tính và đang tính, chỉ khi {@code confirmed}
 * @param latestRound lượt gần nhất của chính điện thoại này, còn hạn hoặc trong phiên đang mở
 * @param buffet vé buffet của bàn, để biết món nào theo vé và còn bao lâu (docs/specs/DIN-9)
 * @param bill bill điện thoại này báo sai được: đang mở, hoặc vừa đóng chưa lâu
 */
record GuestTable(
    String storeName,
    @Nullable UUID logoId,
    @Nullable String address,
    @Nullable String phone,
    String tableName,
    boolean training,
    boolean open,
    boolean confirmed,
    boolean ordering,
    boolean direct,
    int servicePercent,
    long surcharge,
    long hourlyRate,
    int minuteStep,
    @Nullable Rate nextRate,
    List<GuestClock> clocks,
    @Nullable OwnRound latestRound,
    List<CallKind> calls,
    @Nullable GuestOrder order,
    @Nullable GuestBill bill,
    Orders.@Nullable Buffet buffet) {
  /**
   * @param total tổng tiền quán ghi; bàn đã đóng mà mọi món bị hủy thì bằng 0
   * @param closedAt null khi bàn còn mở
   * @param reported đã có người ở bàn báo bill sai
   */
  record GuestBill(long total, @Nullable Instant closedAt, boolean reported) {}

  /** {@code amount} khi chưa dừng là tạm tính. */
  record GuestClock(
      String tableName, Instant startedAt, @Nullable Instant stoppedAt, long amount) {}

  enum RoundState {
    WAITING,
    ACCEPTED,
    REJECTED,
    EXPIRED
  }

  record OwnRound(UUID id, RoundState state, long total, List<RequestedItem> lines) {}

  /** Một món trong lượt khách gửi. Dùng chung cho khách và người xác nhận. */
  record RequestedItem(
      String name,
      List<String> options,
      int quantity,
      long amount,
      @Nullable String note,
      boolean inTicket) {
    static List<RequestedItem> of(GuestRound round) {
      return round.lines().stream()
          .map(l ->
              new RequestedItem(
                  l.name(), l.options(), l.quantity(), l.amount(), l.note(), l.inTicket() != null))
          .toList();
    }
  }
}
