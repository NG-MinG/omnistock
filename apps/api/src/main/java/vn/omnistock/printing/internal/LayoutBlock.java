package vn.omnistock.printing.internal;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotNull;
import org.jspecify.annotations.Nullable;

/**
 * Một khối trên phiếu, theo thứ tự in (docs/specs/PRN-3).
 *
 * @param text chỉ khối {@code TEXT} có; biến viết dạng {@code {{order.number}}}
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
record LayoutBlock(
    @NotNull Type type,
    @Nullable String text,
    @Nullable Align align,
    @Nullable Size size,
    @Nullable Boolean bold) {

  /** Tên nằm trong database: chỉ thêm, không đổi. */
  enum Type {
    LOGO,
    SHOP,
    ADDRESS,
    PHONE,
    TITLE,
    RECIPIENT,
    CUSTOMER,
    GOODS,
    SUMS,
    PAID,
    VALID_UNTIL,
    INVOICE_QR,
    SIGNS,
    PRINTED_AT,
    CASHIER,
    FOOTER,
    TEXT,
    LINE,
    SPACE;

    /** Thêm bao nhiêu lần cũng được. */
    boolean free() {
      return this == TEXT || this == LINE || this == SPACE;
    }
  }

  enum Align {
    LEFT,
    CENTER,
    RIGHT
  }

  enum Size {
    SMALL,
    NORMAL,
    LARGE
  }

  static LayoutBlock of(Type type) {
    return new LayoutBlock(type, null, null, null, null);
  }

  /** Chỉ dòng chữ mới có chữ và kiểu chữ, để hai bố cục giống nhau thì so bằng nhau. */
  LayoutBlock tidy() {
    if (type != Type.TEXT) {
      return of(type);
    }
    return new LayoutBlock(
        type,
        text == null ? "" : text.strip(),
        align == null ? Align.LEFT : align,
        size == null ? Size.NORMAL : size,
        Boolean.TRUE.equals(bold));
  }
}
