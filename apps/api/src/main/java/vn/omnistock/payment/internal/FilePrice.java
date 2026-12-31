package vn.omnistock.payment.internal;

import java.util.List;
import java.util.stream.Stream;

/** {@code quantity} phần cùng một giá. */
record FilePrice(int quantity, long unitPrice) {
  /**
   * Chia tiền một dòng của file cho số phần. Không chia hết thì thành hai giá lệch nhau 1 đồng, để
   * tổng đúng bằng số trong file (docs/specs/CHN-7, quy tắc 18).
   */
  static List<FilePrice> split(long amount, int pieces) {
    long each = amount / pieces;
    int dearer = Math.toIntExact(amount % pieces);
    return Stream.of(new FilePrice(pieces - dearer, each), new FilePrice(dearer, each + 1))
        .filter(p -> p.quantity() > 0)
        .toList();
  }

  long amount() {
    return Math.multiplyExact(unitPrice, quantity);
  }
}
