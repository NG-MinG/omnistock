package vn.omnistock.webshop.internal;

/** Bản đồ hỏng hoặc hết lượt. Không mang theo địa chỉ hay khóa, để lỡ vào log cũng không lộ. */
class MapUnavailableException extends RuntimeException {
  private static final long serialVersionUID = 1L;

  MapUnavailableException(String reason) {
    super(reason);
  }
}
