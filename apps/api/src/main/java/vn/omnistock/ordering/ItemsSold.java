package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Vừa bán một lượt hàng. Phát đúng một lần cho mỗi lượt, trong transaction thêm lượt đó. */
public record ItemsSold(UUID storeId, UUID roundId, UUID senderId, List<Line> lines) {
  /** {@code position}: vị trí trong lượt; không đổi khi dòng bị tách. {@code measured}: số cân. */
  public record Line(
      int position,
      UUID itemId,
      List<UUID> optionIds,
      List<Part> parts,
      int quantity,
      @Nullable Integer measured) {
    public Line {
      optionIds = List.copyOf(optionIds);
      parts = List.copyOf(parts);
    }
  }

  /** {@code quantity} phần của mặt hàng này trong mỗi combo. */
  public record Part(UUID itemId, int quantity) {}

  public ItemsSold {
    lines = List.copyOf(lines);
  }
}
