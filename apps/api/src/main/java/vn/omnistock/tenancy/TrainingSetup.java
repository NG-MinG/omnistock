package vn.omnistock.tenancy;

import java.util.List;

/**
 * Mỗi module tự nói bảng nào của mình được chép sang cửa hàng tập huấn (docs/specs/TEN-5-tap-huan).
 * Chỉ thiết lập; dữ liệu khách, tiền, đơn, sổ không bao giờ nằm ở đây. Module nào có bảng trỏ tới
 * bảng của module khác thì đặt {@code @Order} lớn hơn.
 */
@FunctionalInterface
public interface TrainingSetup {
  /** Cửa hàng, nhân viên. */
  int FIRST = 0;

  /** Ảnh, chỉ trỏ tới cửa hàng. */
  int PHOTOS = 1;

  /** Danh sách hàng: trỏ tới ảnh và cửa hàng. */
  int MENU = 2;

  /** Mọi thứ còn lại. */
  int REST = 3;

  /** Bảng trỏ tới bảng khác thì đứng sau. */
  List<Table> tables();

  /**
   * @param leftEmpty cột không được mang theo, ví dụ bí mật của mã QR
   */
  record Table(String name, List<String> leftEmpty) {
    public static Table of(String name, String... leftEmpty) {
      return new Table(name, List.of(leftEmpty));
    }
  }
}
