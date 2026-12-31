package vn.omnistock.tenancy;

/** Ghi các mốc mở cửa hàng để đại lý biết cửa hàng đang kẹt ở đâu (docs/specs/PAR-1). */
public interface SetupProgress {
  enum Step {
    OWNER_JOINED,
    MENU_ADDED,
    STAFF_JOINED,
    SHIFT_OPENED,
    SOLD
  }

  /**
   * Gọi trong transaction của chính việc đó, <b>trước</b> khi ghi nhật ký. Lần đầu trong ngày mới
   * ghi database.
   */
  void reached(Step step);
}
