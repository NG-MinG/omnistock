package vn.omnistock.ordering.internal;

enum OrderKind {
  DINE_IN,
  TAKEAWAY,
  /** Giao tận nơi, đặt từ trang web (docs/specs/ORD-3). Phí giao nằm ở phụ thu. */
  DELIVERY,
  /** Bán hàng hóa tại quầy: tạo, thu và giao liền một lượt. */
  COUNTER
}
