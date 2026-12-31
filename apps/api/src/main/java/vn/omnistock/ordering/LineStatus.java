package vn.omnistock.ordering;

/** Đúng thứ tự món đi qua; {@code VOIDED} chỉ tới được qua duyệt hủy. */
public enum LineStatus {
  SENT,
  PREPARING,
  READY,
  SERVED,
  VOIDED;

  public boolean canMoveTo(LineStatus next) {
    return this != VOIDED && next != VOIDED && next.ordinal() > ordinal();
  }
}
