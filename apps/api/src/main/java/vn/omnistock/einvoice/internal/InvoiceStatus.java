package vn.omnistock.einvoice.internal;

enum InvoiceStatus {
  /** Khách điền trước khi trả tiền: chờ đơn đóng. */
  HELD,
  WAITING,
  RECORDED,
  CANCELLED
}
