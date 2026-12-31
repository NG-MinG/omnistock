package vn.omnistock.tenancy;

/** Ghi các mốc mở quán để đại lý biết quán đang kẹt ở đâu (docs/specs/PAR-1). */
public interface SetupProgress {
  enum Step {
    OWNER_JOINED,
    MENU_ADDED,
    TABLES_ADDED,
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
