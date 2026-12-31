package vn.omnistock.tenancy;

import static vn.omnistock.tenancy.Role.CASHIER;
import static vn.omnistock.tenancy.Role.DRIVER;
import static vn.omnistock.tenancy.Role.KITCHEN;
import static vn.omnistock.tenancy.Role.MANAGER;
import static vn.omnistock.tenancy.Role.WAITER;
import static vn.omnistock.tenancy.Role.WAREHOUSE;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/**
 * Từng việc chủ quán tắt được ở một vai trò riêng (docs/specs/TEN-11), theo bảng ở mục 9 của
 * docs/08-nghiep-vu-chuan. Mặc định ai cũng có đủ. Tên nằm trong database: chỉ thêm, không đổi.
 */
public enum Right {
  // Bán hàng
  TABLE(MANAGER, CASHIER, WAITER),
  ORDER(MANAGER, CASHIER, WAITER),
  COUNTER(MANAGER, CASHIER),
  BILL(MANAGER, CASHIER, WAITER),
  SERVED(MANAGER, CASHIER, WAITER),
  COOK(MANAGER, KITCHEN),
  /** Nhận lượt khách gọi qua mã QR, lời gọi nhân viên. */
  GUEST_ROUND(MANAGER, CASHIER, WAITER),
  WEB_ORDER(MANAGER, CASHIER, WAITER),
  DELIVERED(MANAGER, CASHIER, WAITER, DRIVER),
  SEAT(MANAGER, CASHIER, WAITER),
  BOOKING(MANAGER, CASHIER),
  APPOINTMENT(MANAGER, CASHIER),
  QUOTE(MANAGER, CASHIER),
  CANCEL_ASK(MANAGER, CASHIER, WAITER),
  CANCEL_DECIDE(MANAGER, KITCHEN),
  CLOCK(MANAGER),
  /** Thêm giờ ăn cho bàn buffet. */
  BUFFET_EXTEND(MANAGER),

  // Tiền
  /** Thu tiền, mở ca. Ca đang mở thì người giữ luôn đóng được. */
  SHIFT(MANAGER, CASHIER),
  /** Sổ ngày, ca của người khác. */
  DAY(MANAGER),
  /** Tự đặt giảm giá, tặng món, báo giá thấp hơn giá bán. */
  DISCOUNT(MANAGER, CASHIER),
  DISCOUNT_DECIDE(MANAGER),
  SURCHARGE(MANAGER),
  /** Hoàn tiền, đổi trả. */
  RETURN(MANAGER, CASHIER),
  /** Thu, chi ngoài bán hàng. */
  CASH_MOVE(MANAGER, CASHIER),
  /** Duyệt hoàn tiền, đổi trả, thu chi. */
  MONEY_DECIDE(MANAGER),
  /** Ghi nợ cho khách. */
  CREDIT(MANAGER, CASHIER),
  DEBT(MANAGER, CASHIER),
  DEPOSIT(MANAGER, CASHIER),
  DEPOSIT_KEEP(MANAGER),
  DRAWER(MANAGER),
  PAYOUT(MANAGER),
  /** Nhập đơn từ file sàn: đường duy nhất đặt giá ngoài thực đơn. */
  CHANNEL_IMPORT(MANAGER),
  /** Ghi yêu cầu xuất hóa đơn cho một đơn. */
  INVOICE_ASK(MANAGER, CASHIER),
  /** Danh sách hóa đơn, ghi số, tải bảng kê. */
  INVOICE(MANAGER),

  // Hàng và kho
  SOLD_OUT(MANAGER, CASHIER, KITCHEN),
  /** Thực đơn, giá chung. */
  MENU(MANAGER),
  STORE_PRICE(MANAGER),
  STOCK_IN(MANAGER, WAREHOUSE),
  STOCK_OUT(MANAGER, KITCHEN, WAREHOUSE),
  STOCK_VIEW(MANAGER),
  STOCK_DECIDE(MANAGER),
  PURCHASE(MANAGER),
  RECIPE(MANAGER),

  // Khách hàng
  LOOKUP(MANAGER, CASHIER),
  /** Danh sách khách, mức được nợ; xem điểm và voucher. */
  CUSTOMERS(MANAGER),

  // Quản lý
  REPORTS(MANAGER),
  ALERTS(MANAGER),
  STAFF(MANAGER),
  WORKER_PAY(MANAGER),
  TABLE_SETUP(MANAGER),
  WEB_SHOP(MANAGER),
  /** Sửa mẫu in. */
  PRINT_SETUP(MANAGER);

  private final Set<Role> holders;

  Right(Role... holders) {
    this.holders = Set.of(holders);
  }

  /** Vai trò vốn không có quyền này thì bớt cũng không có nghĩa gì. */
  public boolean heldBy(Collection<Role> roles) {
    return roles.stream().anyMatch(holders::contains);
  }

  /** Không có quyền này thì những việc sau cũng không làm được. */
  private Set<Right> dependents() {
    return switch (this) {
      case SHIFT -> EnumSet.of(COUNTER, RETURN, CASH_MOVE, CREDIT, DEBT, DEPOSIT, CHANNEL_IMPORT);
      case ORDER -> EnumSet.of(COUNTER);
      default -> EnumSet.noneOf(Right.class);
    };
  }

  /** Thêm phần kéo theo: không tin màn hình đã gửi đủ. */
  public static Set<Right> withDependents(Collection<Right> denied) {
    var all = EnumSet.noneOf(Right.class);
    for (var right : denied) {
      all.add(right);
      all.addAll(right.dependents());
    }
    return all;
  }
}
