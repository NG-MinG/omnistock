package vn.omnistock.tenancy;

import java.util.Arrays;
import java.util.List;
import lombok.Getter;

/**
 * Mọi mức quán tự đặt được (docs/specs/TEN-9-cau-hinh). Tên lưu trong database và nhật ký nên không
 * đổi; bỏ một mức thì giữ lại tên. Giới hạn ở đây chặn gõ nhầm và giữ các hàng rào chống lạm dụng.
 */
@Getter
public enum Setting {
  /**
   * Phần nào hiện ở cửa hàng. Tắt chỉ ẩn khỏi màn hình, không xóa và không khóa dữ liệu. Mức mặc
   * định còn tùy ngành (docs/specs/TEN-8).
   */
  SHOW_TABLES(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_KITCHEN(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_COUNTER(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_BOOKINGS(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  /** Tắt sẵn, trừ ngành dịch vụ. */
  SHOW_APPOINTMENTS(Group.FEATURE, Unit.SWITCH, 0, 0, 1),
  /** Tắt sẵn, trừ ngành bán theo công trình. */
  SHOW_QUOTES(Group.FEATURE, Unit.SWITCH, 0, 0, 1),
  /** Tắt sẵn ở mọi ngành (docs/specs/DIN-9). */
  SHOW_BUFFET(Group.FEATURE, Unit.SWITCH, 0, 0, 1),
  SHOW_WEB_ORDERS(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_CHANNELS(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_STOCK(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_PURCHASING(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_CUSTOMERS(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_OFFERS(Group.FEATURE, Unit.SWITCH, 1, 0, 1),
  SHOW_INVOICES(Group.FEATURE, Unit.SWITCH, 1, 0, 1),

  /** Phải ghi "đã mang ra" từng món rồi mới đóng bàn được. Tắt: đóng bàn thì tự ghi. */
  SERVE_FIRST(Group.KITCHEN, Unit.SWITCH, 0, 0, 1),
  /** Bếp bấm lúc bắt đầu nấu. Tắt: chỉ báo nấu xong (docs/specs/TEN-12). */
  COOK_START(Group.KITCHEN, Unit.SWITCH, 1, 0, 1),
  /** Thu đủ thì màn hình tự gửi lệnh đóng bill, đóng bàn (docs/specs/TEN-12). */
  CLOSE_WHEN_PAID(Group.TABLES, Unit.SWITCH, 1, 0, 1),
  /** Bếp hoàn tác "Nấu xong" trong bao lâu; 0 là không cho. */
  KITCHEN_UNDO(Group.KITCHEN, Unit.MINUTES, 2, 0, 15),

  /** Mở nhầm bàn tính giờ, đóng trong lúc này thì không tính tiền. */
  CLOCK_FREE(Group.TABLES, Unit.MINUTES, 5, 0, 30),
  /** Bàn buffet còn chừng này thì báo sắp hết giờ (docs/specs/DIN-9). */
  BUFFET_SOON(Group.TABLES, Unit.MINUTES, 15, 5, 60),
  /** Sơ đồ bàn hiện khách sắp tới trước bao lâu. */
  BOOKING_SHOWN(Group.TABLES, Unit.HOURS, 3, 1, 12),
  /** Nhân viên ghi đặt bàn xa nhất. */
  BOOKING_AHEAD(Group.TABLES, Unit.DAYS, 180, 7, 365),

  /** Tắt: khách quét mã chỉ xem thực đơn và bill. */
  QR_ORDER(Group.QR, Unit.SWITCH, 1, 0, 1),
  /** Điện thoại đã được nhận thì gọi thẳng xuống bếp. Tắt: lượt nào cũng chờ nhân viên. */
  QR_DIRECT(Group.QR, Unit.SWITCH, 1, 0, 1),
  QR_ITEM_QUANTITY(Group.QR, Unit.COUNT, 10, 1, 50),
  QR_ROUND_TOTAL(Group.QR, Unit.DONG, 1_000_000, 100_000, 20_000_000),
  /** Số lượt gọi thẳng trong 10 phút. */
  QR_ROUNDS(Group.QR, Unit.COUNT, 5, 1, 20),
  QR_TABLE_WAITING(Group.QR, Unit.COUNT, 5, 1, 20),
  QR_ROUND_WAITS(Group.QR, Unit.MINUTES, 30, 5, 120),
  /** Bàn đóng rồi khách còn xem và báo bill sai được bao lâu. */
  QR_BILL_KEPT(Group.QR, Unit.HOURS, 2, 1, 24),

  GUEST_BOOKING_NOTICE(Group.GUEST_BOOKING, Unit.MINUTES, 60, 0, 1_440),
  GUEST_BOOKING_AHEAD(Group.GUEST_BOOKING, Unit.DAYS, 30, 1, 180),
  GUEST_BOOKING_LENGTH(Group.GUEST_BOOKING, Unit.MINUTES, 120, 30, 360),
  GUEST_BOOKING_OPEN(Group.GUEST_BOOKING, Unit.COUNT, 2, 1, 10),
  GUEST_BOOKING_WAITING(Group.GUEST_BOOKING, Unit.COUNT, 50, 5, 200),

  WEB_ORDER_WAITS(Group.WEB_ORDER, Unit.MINUTES, 30, 5, 120),
  WEB_SCHEDULED_WAITS(Group.WEB_ORDER, Unit.HOURS, 12, 1, 48),
  WEB_ORDER_AHEAD(Group.WEB_ORDER, Unit.DAYS, 7, 1, 30),
  WEB_GUEST_WAITING(Group.WEB_ORDER, Unit.COUNT, 3, 1, 10),
  WEB_STORE_WAITING(Group.WEB_ORDER, Unit.COUNT, 50, 5, 200),
  /** Số lượt hỏi bản đồ mỗi ngày; hết thì khách chọn khu vực (docs/specs/ORD-5). */
  WEB_MAP_CALLS(Group.WEB_ORDER, Unit.COUNT, 1_000, 100, 5_000),

  /** Phiếu có mã QR để khách tự điền thông tin xuất hóa đơn (docs/specs/EIN-1). */
  INVOICE_BY_GUEST(Group.INVOICE, Unit.SWITCH, 0, 0, 1),
  /** Bill đóng rồi khách còn điền được bao lâu. */
  INVOICE_GUEST_HOURS(Group.INVOICE, Unit.HOURS, 24, 1, 72),

  /**
   * Không ai duyệt thì người xin được hủy trước, quản lý duyệt sau (docs/specs/DIN-1, mục "Hủy
   * trước, duyệt sau"). Không áp dụng khi đã in tạm tính.
   */
  LATE_CANCEL(Group.APPROVAL, Unit.SWITCH, 0, 0, 1),
  LATE_CANCEL_WAIT(Group.APPROVAL, Unit.MINUTES, 2, 1, 30),
  LATE_CANCEL_AMOUNT(Group.APPROVAL, Unit.DONG, 100_000, 10_000, 2_000_000),
  /** Số lần mỗi người, mỗi ngày kinh doanh. */
  LATE_CANCEL_COUNT(Group.APPROVAL, Unit.COUNT, 2, 1, 20),

  /** Khoản chi khác tới mức này thì khỏi chờ duyệt; 0 là khoản nào cũng chờ. */
  PETTY_CASH(Group.STAFF, Unit.DONG, 0, 0, 2_000_000),
  /** Tổng các khoản khỏi chờ duyệt trong một ca. */
  PETTY_CASH_SHIFT(Group.STAFF, Unit.DONG, 300_000, 10_000, 10_000_000),
  /** Quá hạn này thì chỉ chủ, quản lý lập phiếu trả hàng. */
  RETURN_BY_CASHIER(Group.STAFF, Unit.DAYS, 30, 0, 365),
  /** Bếp duyệt hủy món chưa nấu. Tắt: chỉ chủ, quản lý. */
  KITCHEN_CANCELS(Group.STAFF, Unit.SWITCH, 1, 0, 1),
  /** Quản lý đổi giá bán. Tắt: chỉ chủ. */
  MANAGER_PRICES(Group.STAFF, Unit.SWITCH, 1, 0, 1, true),
  /** Hạn trả nợ điền sẵn cho khách mới. */
  CREDIT_TERM(Group.CUSTOMER, Unit.DAYS, 30, 1, 365, true),
  TIER_WINDOW(Group.CUSTOMER, Unit.DAYS, 365, 30, 730, true),
  POINTS_SOON(Group.CUSTOMER, Unit.DAYS, 30, 1, 90, true),
  /** Chỉ rút ngắn được: giữ thông tin khách lâu hơn cần căn cứ pháp lý. */
  GUEST_DETAILS_KEPT(Group.CUSTOMER, Unit.DAYS, 30, 7, 30),

  /** Khách không gọi được món thiếu nguyên liệu theo sổ kho; nhân viên vẫn bán được. */
  SOLD_OUT_BY_STOCK(Group.STOCK, Unit.SWITCH, 0, 0, 1),
  EXPIRY_SOON(Group.STOCK, Unit.DAYS, 7, 1, 90),
  /** Nhắc trước khi tới hạn trả nhà cung cấp. */
  SUPPLIER_DUE_SOON(Group.STOCK, Unit.DAYS, 3, 1, 30),
  LOSS_SLIPS(Group.STOCK, Unit.COUNT, 3, 1, 20),
  LOSS_AMOUNT(Group.STOCK, Unit.DONG, 100_000, 10_000, 10_000_000),
  LOSS_TIMES(Group.STOCK, Unit.TIMES, 3, 2, 10),

  ALERT_CANCEL_AFTER_BILL(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_CANCEL_AFTER_BILL_AMOUNT(Group.ALERT, Unit.DONG, 100_000, 10_000, 10_000_000),
  ALERT_DISCOUNT_AFTER_BILL(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_DISCOUNT_AFTER_BILL_AMOUNT(Group.ALERT, Unit.DONG, 100_000, 10_000, 10_000_000),
  ALERT_REFUND_WITHOUT_GOODS(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_REFUND_WITHOUT_GOODS_AMOUNT(Group.ALERT, Unit.DONG, 100_000, 10_000, 10_000_000),
  ALERT_DEPOSIT_ELSEWHERE(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_DEPOSIT_ELSEWHERE_AMOUNT(Group.ALERT, Unit.DONG, 100_000, 10_000, 10_000_000),
  ALERT_CASH_DIFFERENCE(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_CASH_DIFFERENCE_AMOUNT(Group.ALERT, Unit.DONG, 50_000, 5_000, 5_000_000),
  /** Số ca lệch trong {@link #ALERT_CASH_DIFFERENCE_OF} ca gần nhất. */
  ALERT_CASH_DIFFERENCE_SHIFTS(Group.ALERT, Unit.COUNT, 3, 1, 5),
  ALERT_CASH_DIFFERENCE_OF(Group.ALERT, Unit.COUNT, 5, 5, 30),
  ALERT_CANCEL_RATE(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_CANCEL_RATE_DAYS(Group.ALERT, Unit.DAYS, 7, 1, 30),
  ALERT_CANCEL_RATE_ORDERS(Group.ALERT, Unit.COUNT, 20, 5, 500),
  ALERT_CANCEL_RATE_CANCELLED(Group.ALERT, Unit.COUNT, 5, 2, 100),
  ALERT_CANCEL_RATE_TIMES(Group.ALERT, Unit.TIMES, 3, 2, 10),
  ALERT_STOCK_LOSS(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_STOCK_LOSS_DAYS(Group.ALERT, Unit.DAYS, 30, 7, 90),
  ALERT_STOCK_LOSS_PORTIONS(Group.ALERT, Unit.COUNT, 50, 5, 1_000),
  ALERT_STOCK_LOSS_PERCENT(Group.ALERT, Unit.PERCENT, 10, 1, 50),
  ALERT_CLOCK_STOPPED(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_CLOCK_STOPPED_AFTER(Group.ALERT, Unit.MINUTES, 30, 10, 180),
  ALERT_CLOCK_STOPPED_DAYS(Group.ALERT, Unit.DAYS, 7, 1, 30),
  ALERT_CLOCK_STOPPED_COUNT(Group.ALERT, Unit.COUNT, 3, 1, 50),
  ALERT_CLOCK_STOPPED_PERCENT(Group.ALERT, Unit.PERCENT, 10, 1, 100),
  ALERT_POINTS_OFTEN(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_POINTS_OFTEN_BILLS(Group.ALERT, Unit.COUNT, 3, 2, 20),
  ALERT_GROUP_PRICE_OFTEN(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_GROUP_PRICE_BILLS(Group.ALERT, Unit.COUNT, 3, 2, 50),
  /** Bàn buffet đóng mà thiếu vé, tính theo số khách cao nhất từng ghi (docs/specs/DIN-9). */
  ALERT_TICKETS_SHORT(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_TICKETS_SHORT_AMOUNT(Group.ALERT, Unit.DONG, 100_000, 0, 100_000_000),
  /** Đơn nhập từ file sàn thấp hơn giá kênh (docs/specs/CHN-7). */
  ALERT_CHANNEL_PRICE_LOW(Group.ALERT, Unit.SWITCH, 1, 0, 1),
  ALERT_CHANNEL_PRICE_LOW_PERCENT(Group.ALERT, Unit.PERCENT, 30, 1, 100),
  /** Đã xem một cảnh báo thì bao lâu sau mới báo lại cùng người, cùng việc. */
  ALERT_QUIET(Group.ALERT, Unit.DAYS, 7, 1, 30),
  /** Tiền thu hộ chưa được trả quá bấy lâu thì đánh dấu để xem lại (docs/specs/CHN-0). */
  CHANNEL_LATE(Group.ALERT, Unit.DAYS, 15, 1, 90),
  COURIER_LATE(Group.ALERT, Unit.DAYS, 15, 1, 90);

  public enum Group {
    FEATURE,
    KITCHEN,
    TABLES,
    QR,
    GUEST_BOOKING,
    WEB_ORDER,
    INVOICE,
    APPROVAL,
    STAFF,
    CUSTOMER,
    STOCK,
    ALERT
  }

  public enum Unit {
    SWITCH,
    MINUTES,
    HOURS,
    DAYS,
    COUNT,
    TIMES,
    PERCENT,
    DONG
  }

  private final Group group;
  private final Unit unit;

  /** Mức dùng khi quán chưa đặt gì. */
  private final long standard;

  private final long min;
  private final long max;

  /** Khách và điểm dùng chung mọi cửa hàng nên không đặt riêng từng nơi được. */
  private final boolean shopWide;

  Setting(Group group, Unit unit, long standard, long min, long max) {
    this(group, unit, standard, min, max, false);
  }

  Setting(Group group, Unit unit, long standard, long min, long max, boolean shopWide) {
    this.group = group;
    this.unit = unit;
    this.standard = standard;
    this.min = min;
    this.max = max;
    this.shopWide = shopWide;
  }

  public boolean allows(long value) {
    return value >= min && value <= max;
  }

  public static List<Setting> all() {
    return Arrays.asList(values());
  }
}
