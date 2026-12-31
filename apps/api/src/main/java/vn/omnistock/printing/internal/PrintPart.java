package vn.omnistock.printing.internal;

import java.util.EnumSet;
import java.util.Set;
import vn.omnistock.printing.PrintKind;

/** Dòng tắt được trên phiếu. Tiền, giảm giá, số đơn, giờ, tên quán không có ở đây. */
enum PrintPart {
  LOGO,
  ADDRESS,
  PHONE,
  CASHIER,
  CUSTOMER,
  FOOTER;

  static Set<PrintPart> of(PrintKind kind) {
    return switch (kind) {
      case BILL, RECEIPT -> EnumSet.allOf(PrintPart.class);
      case KITCHEN -> EnumSet.noneOf(PrintPart.class);
      case DELIVERY -> EnumSet.of(LOGO, ADDRESS, PHONE, CASHIER, FOOTER);
      case RETURN -> EnumSet.of(LOGO, ADDRESS, PHONE, CASHIER, FOOTER);
      case QUOTE -> EnumSet.of(LOGO, ADDRESS, PHONE, CASHIER, CUSTOMER, FOOTER);
      case CASH_MOVE, SHIFT, STOCK -> EnumSet.of(LOGO, ADDRESS, PHONE);
    };
  }
}
