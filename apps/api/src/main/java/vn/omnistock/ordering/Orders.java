package vn.omnistock.ordering;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Đơn hàng cho module khác. Nơi gọi đã kiểm quyền và cửa hàng; mọi lệnh ghi chạy trong transaction
 * của nơi gọi và giữ khóa đơn tới lúc commit.
 */
public interface Orders {
  /**
   * Số để hiện trên sơ đồ bàn, cộng mọi bill đang mở của bàn. {@code waiting} và {@code ready} đếm
   * theo phần. {@code ordered}: còn món chưa hủy, kể cả khi món được tặng nên tổng bằng 0.
   */
  record Summary(
      int bills,
      boolean ordered,
      long total,
      long due,
      long waiting,
      long ready,
      long pendingCancels,
      boolean billPrinted) {
    public Summary plus(Summary other) {
      return new Summary(
          bills + other.bills,
          ordered || other.ordered,
          total + other.total,
          due + other.due,
          waiting + other.waiting,
          ready + other.ready,
          pendingCancels + other.pendingCancels,
          billPrinted || other.billPrinted);
    }
  }

  /** Đơn đang bị khóa để thu hoặc hoàn tiền. {@code due} âm nghĩa là đã thu dư. */
  record Account(
      String label,
      boolean open,
      boolean awaitingReturn,
      boolean atTable,
      long total,
      long due,
      boolean billPrinted,
      SalesChannel channel) {}

  /**
   * Một món muốn gọi. Giá không có ở đây vì server tự lấy từ thực đơn. {@code measured}: số cân,
   * trống với món thường (docs/specs/CAT-12). {@code workerId}: người làm dịch vụ
   * (docs/specs/SVC-2).
   */
  record RoundLine(
      UUID itemId,
      List<UUID> optionIds,
      int quantity,
      @Nullable Integer measured,
      @Nullable String note,
      @Nullable UUID workerId) {
    public RoundLine {
      optionIds = List.copyOf(optionIds);
    }

    public RoundLine(UUID itemId, List<UUID> optionIds, int quantity, @Nullable String note) {
      this(itemId, optionIds, quantity, null, note, null);
    }

    /** Vào mã băm để nhận ra lượt gửi lại, nên món thường phải giữ nguyên dạng cũ. */
    @Override
    public String toString() {
      return "RoundLine[itemId=%s, optionIds=%s, quantity=%d, note=%s%s%s]"
          .formatted(
              itemId,
              optionIds,
              quantity,
              note,
              measured == null ? "" : ", measured=" + measured,
              workerId == null ? "" : ", workerId=" + workerId);
    }
  }

  /**
   * Một ngày kinh doanh. {@code sales} là số bán của các đơn đã hoàn tất: sau giảm giá, gồm phí
   * dịch vụ, phụ thu bàn và tiền giờ. {@code refusedCancels} là tiền món nhân viên đã hủy trước mà
   * quản lý không đồng ý.
   */
  record DaySales(
      long completedOrders,
      long openOrders,
      long sales,
      long discounted,
      long serviceFees,
      long surcharges,
      long timeCharges,
      long refunded,
      long cancelledItems,
      long cancelledAmount,
      long wastedAmount,
      long refusedCancels,
      List<HourSales> hours) {
    public DaySales {
      hours = List.copyOf(hours);
    }
  }

  /** Các đơn đóng trong một giờ đồng hồ Việt Nam; cộng mọi giờ thì bằng {@code sales} của ngày. */
  record HourSales(int hour, long orders, long sales) {}

  /**
   * @param orders số đơn người này gửi món hoặc xin hủy món
   * @param cancelledOrders số đơn trong đó có món được duyệt hủy theo yêu cầu của người này
   */
  record CancelRate(UUID userId, long orders, long cancelledOrders) {}

  /** {@code surcharge}: phụ thu của bàn, chốt cho bill này. */
  void open(CurrentUser user, UUID storeId, UUID orderId, String label, long surcharge);

  /** Khách sang bàn đắt hơn hoặc gộp thêm bàn: cộng vào bill đang nhận món. */
  void addSurcharge(CurrentUser user, UUID mainId, long amount, String tableName);

  /** Tiền giờ vừa chốt, cộng vào bill đang mở. */
  void addTime(UUID orderId, long amount);

  /** Sửa tiền giờ đã vào bill. Khách đã trả khoản bị bớt thì từ chối. */
  void changeTime(UUID orderId, long difference);

  /** Bỏ tiền giờ khỏi bill để tính lại; false nếu bill đã đóng hoặc khách đã trả khoản này. */
  boolean takeBackTime(UUID orderId, long amount);

  /** Phụ thu đã chốt của các bill đang mở, kể cả khi chưa gọi món. */
  long surcharge(UUID mainId);

  /**
   * Đổi tên hiện cho bếp khi chuyển bàn; ghi lại từng món đã đi theo.
   *
   * @param tableName tên bàn trước khi chuyển
   */
  void relabel(CurrentUser user, UUID mainId, String tableName, String label);

  /**
   * Bill nhận món gọi thêm. Bill chính đã đóng riêng thì là một bill còn mở trong nhóm; cả nhóm đã
   * đóng thì là bill chính.
   *
   * @param own bill riêng của bàn gộp, được ưu tiên nếu còn mở; đã dồn thì theo bill nhận món của
   *     nó
   */
  UUID receivingBill(UUID mainId, @Nullable UUID own);

  /** Trong các đơn này, đơn nào là bill của bàn có bill chính {@code mainId}. */
  List<UUID> inGroup(UUID mainId, Collection<UUID> orderIds);

  /** Mọi nhân viên từng thao tác trên các bill của bàn. */
  List<UUID> handledBy(UUID mainId);

  /** Bill đã đóng riêng trong khi bàn còn khách. */
  record ClosedBill(UUID id, String label, boolean main, long total) {}

  List<ClosedBill> closedBills(UUID mainId);

  /**
   * Gộp các bill của hai bàn vào một nhóm.
   *
   * @param oneBill dồn món của bàn {@code otherMainId} về bill của bàn {@code mainId}
   * @return bill đi theo bàn kia; đã dồn thì {@link #receivingBill} dẫn tới bill nhận món
   */
  UUID join(CurrentUser user, UUID mainId, UUID otherMainId, boolean oneBill);

  /** Một bill rời nhóm để theo bàn {@code label}. */
  void separate(CurrentUser user, UUID mainId, UUID orderId, String label);

  /**
   * Đóng riêng một bill. Bill đã đóng thì không đổi gì.
   *
   * @param shortReason vì sao số vé buffet ít hơn số khách; chỉ cần khi đóng bill cuối của bàn
   * @return bàn còn bill nào mở không
   */
  boolean closeBill(CurrentUser user, UUID mainId, UUID orderId, @Nullable String shortReason);

  /** Có bill nào của bàn còn mở không. Nơi gọi đang giữ khóa phiên bàn. */
  boolean anyOpen(UUID mainId);

  /**
   * Đóng mọi bill còn mở của bàn, hoặc không bill nào. Bill không còn món tính tiền thì thành đơn
   * hủy.
   *
   * @param shortReason như ở {@link #closeBill}
   */
  void close(CurrentUser user, UUID mainId, @Nullable String shortReason);

  /**
   * Gửi bếp một lượt. Gửi lại cùng ID và nội dung thì không thêm món.
   *
   * @param senderId null khi khách tự gọi, không nhân viên nào chịu trách nhiệm
   */
  void sendRound(
      @Nullable UUID senderId, UUID storeId, UUID orderId, UUID roundId, List<RoundLine> lines);

  /** Giá khách thấy lúc bấm gửi; {@code inTicket} có thì lúc đó món này theo vé của bàn. */
  record Agreed(long unitPrice, MenuQuotes.@Nullable InTicket inTicket) {}

  /**
   * Như {@link #sendRound}, nhưng theo giá đã hứa với khách thay vì giá lúc này. {@code askedAt}:
   * lúc khách gửi, để lượt gửi trước giờ ngừng nhận món theo vé vẫn được nhận.
   */
  void sendAgreedRound(
      @Nullable UUID senderId,
      UUID storeId,
      UUID orderId,
      UUID roundId,
      List<RoundLine> wanted,
      List<Agreed> agreed,
      Instant askedAt);

  /**
   * Đơn khách đặt qua web, vừa được nhận làm.
   *
   * @param id cũng là mã của lượt món duy nhất
   * @param unitPrices giá đã báo cho khách, theo thứ tự {@code lines}
   */
  record WebSale(
      UUID storeId,
      UUID id,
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

  /** Tạo đơn và gửi bếp. Món vừa hết thì từ chối cả đơn. */
  void openWeb(CurrentUser user, WebSale sale);

  /** Mọi bill đang mở của bàn, gộp lại. */
  GuestOrder forGuests(UUID mainId);

  /**
   * Mức phí dịch vụ khách sẽ trả cho món gọi thêm.
   *
   * @param mainId null khi bàn chưa mở: mức hiện tại của cửa hàng
   */
  int servicePercent(UUID storeId, @Nullable UUID mainId);

  /**
   * Số khách của bàn có bill chính này; trống là chưa biết (docs/specs/DIN-7).
   *
   * @param reason bắt buộc khi bớt khách ở bàn có vé buffet
   */
  void seat(CurrentUser user, UUID mainId, @Nullable Integer guests, @Nullable String reason);

  /**
   * Vé buffet của một bàn (docs/specs/DIN-9).
   *
   * @param tickets số vé, cũng là số khách đã trả
   * @param categoryIds các nhóm món theo vé, đã chốt lúc bán vé
   * @param soonAt từ lúc này thì nhắc sắp hết giờ
   * @param lastOrderAt từ lúc này thì không nhận món theo vé nữa
   * @param endsAt trống, cùng hai mốc trên, là không giới hạn giờ
   * @param now giờ máy chủ, vì đồng hồ máy khách có thể sai
   */
  record Buffet(
      UUID planId,
      String plan,
      int tickets,
      List<UUID> categoryIds,
      Instant startedAt,
      @Nullable Instant soonAt,
      @Nullable Instant lastOrderAt,
      @Nullable Instant endsAt,
      int extendedMinutes,
      Instant now) {
    public Buffet {
      categoryIds = List.copyOf(categoryIds);
    }
  }

  /** Theo ID bill chính; bàn không có vé thì không có. */
  Map<UUID, Buffet> buffets(Collection<UUID> mainIds);

  /** Để báo giá cho bàn này lúc này; trống là không có vé. */
  MenuQuotes.@Nullable Buffet ticketsOf(UUID mainId);

  /** Theo ID bill chính; bàn chưa ghi số khách thì không có. */
  Map<UUID, Integer> guests(Collection<UUID> mainIds);

  /** Theo ID bill chính. */
  Map<UUID, Summary> summaries(Collection<UUID> mainIds);

  Map<UUID, SalesChannel> channels(Collection<UUID> orderIds);

  Map<UUID, String> labels(Collection<UUID> orderIds);

  /** Đơn thuộc cửa hàng nào; mã không có thật thì không có trong kết quả. */
  Map<UUID, UUID> stores(Collection<UUID> orderIds);

  /** Tên công trình của đơn giao theo báo giá; đơn khác không có trong kết quả. */
  Map<UUID, String> sites(Collection<UUID> orderIds);

  /** Đơn chưa hủy đã lập cho một lịch hẹn. */
  record AppointmentSale(UUID orderId, String label) {}

  /** Theo mã lịch hẹn; lịch chưa tính tiền thì không có. */
  Map<UUID, AppointmentSale> ofAppointments(Collection<UUID> appointmentIds);

  enum SaleState {
    OPEN,
    COMPLETED,
    /** Đã hủy, hoặc đã dồn sang bill khác. */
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

  /** Đơn không có bàn: khách đã nhận hết và đã trả đủ thì đóng. Đơn đã đóng thì không đổi gì. */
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
