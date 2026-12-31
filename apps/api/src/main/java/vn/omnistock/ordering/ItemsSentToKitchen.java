package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Vừa gửi bếp một lượt. Phát đúng một lần cho mỗi lượt, trong transaction gửi bếp.
 *
 * @param senderId null khi khách tự gọi
 */
public record ItemsSentToKitchen(
    UUID storeId, UUID roundId, @Nullable UUID senderId, List<Line> lines) {
  /**
   * {@code position}: vị trí trong lượt; không đổi khi món bị tách phần hay chuyển bill. {@code
   * measured}: số cân.
   */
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

  /** {@code quantity} phần của món này trong mỗi combo. */
  public record Part(UUID itemId, int quantity) {}

  public ItemsSentToKitchen {
    lines = List.copyOf(lines);
  }
}
