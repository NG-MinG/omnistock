package vn.omnistock.ordering.internal;

enum OrderStatus {
  OPEN,
  COMPLETED,
  CANCELLED,
  /** Mọi món đã chuyển sang bill khác; đây không phải đơn hủy. */
  MERGED
}
