package vn.omnistock.printing;

/** Loại phiếu in được (docs/specs/PRN-1). Tên nằm trong database: chỉ thêm, không đổi. */
public enum PrintKind {
  /** Tạm tính: khách chưa trả đủ. */
  BILL,
  /** Đã thu đủ. Không phải hóa đơn. */
  RECEIPT,
  DELIVERY,
  RETURN,
  CASH_MOVE,
  SHIFT,
  /** Phiếu nhập, xuất, kiểm kê, chuyển kho. */
  STOCK,
  QUOTE
}
