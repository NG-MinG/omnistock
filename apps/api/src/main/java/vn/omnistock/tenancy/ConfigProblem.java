package vn.omnistock.tenancy;

import vn.omnistock.error.BusinessException;

/** Vì sao một phần chưa trả về hay chép tới cửa hàng này được. Tên là mã lỗi API, không đổi. */
public enum ConfigProblem {
  TABLES_EXIST("Cửa hàng nhận đã có bàn nên không chép bàn sang được"),
  STORE_PLACE_MISSING("Phí theo km cần vị trí cửa hàng nhận, mà cửa hàng này chưa đặt vị trí"),
  WEB_SHOP_NO_WAY(
      "Trang đang nhận đơn mà bản này không có cách nhận hàng nào. Tắt nhận đơn trước đã"),
  MAPS_NOT_READY("Máy chủ chưa nối bản đồ nên chưa tính phí theo km được");

  private final String message;

  ConfigProblem(String message) {
    this.message = message;
  }

  public BusinessException refusal() {
    return BusinessException.conflict(name(), message);
  }
}
