package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/** Vừa duyệt nhận lại hàng đã bán. Chỉ gồm món có hàng về. */
public record ItemsReturned(UUID storeId, UUID returnId, UUID approvedBy, List<Line> lines) {
  /**
   * {@code quantity} phần của món ở vị trí {@code soldPosition} trong lượt gọi.
   *
   * @param position vị trí trong phiếu trả
   * @param damaged hỏng nên không bán lại được
   */
  public record Line(int position, UUID roundId, int soldPosition, int quantity, boolean damaged) {}

  public ItemsReturned {
    lines = List.copyOf(lines);
  }
}
