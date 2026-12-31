package vn.omnistock.ordering;

/** Đúng thứ tự mặt hàng đi qua; {@code VOIDED} chỉ tới được qua duyệt hủy. */
public enum LineStatus {
  /** Chưa giao cho khách. */
  READY,
  /** Đã giao. */
  SERVED,
  VOIDED
}
