package vn.omnistock.catalog.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Một loại vé buffet (docs/specs/DIN-9). {@code minutes} trống là không giới hạn giờ ăn. {@code
 * lastOrderMinutes}: ngừng nhận món theo vé trước khi hết giờ bao lâu. {@code categoryIds}: các
 * nhóm món đi kèm.
 */
record BuffetPlanView(
    UUID id,
    @NotBlank @Size(max = 60) String name,
    @Nullable @Min(30) @Max(300) Integer minutes,
    @NotNull @Min(0) @Max(60) Integer lastOrderMinutes,
    @NotNull @Size(min = 1, max = 100, message = "chọn ít nhất một nhóm món")
        List<@NotNull UUID> categoryIds,
    @NotNull @Size(min = 1, max = 10, message = "cần từ 1 tới 10 vé")
        List<@NotNull @Valid TicketView> tickets,
    @NotNull Boolean active,
    @Nullable Integer version) {
  /** Một vé cho một khách. {@code price} là giá chung; cửa hàng và lịch giá đổi như món thường. */
  record TicketView(
      @NotNull UUID itemId,
      @NotBlank @Size(max = 100) String name,
      @NotNull @Min(0) @Max(Menu.MAX_PRICE) Long price,
      @Nullable Integer version) {}

  @AssertTrue(message = "giờ ngừng nhận món phải ngắn hơn giờ ăn")
  boolean isLastOrderFitting() {
    return minutes == null || lastOrderMinutes == null || lastOrderMinutes < minutes;
  }

  @AssertTrue(message = "có vé bị lặp")
  boolean isTicketsDistinct() {
    return tickets == null
        || tickets.contains(null)
        || tickets.stream().map(TicketView::itemId).distinct().count() == tickets.size();
  }

  /** Cùng nội dung, kể cả khi gửi lại lúc chưa kịp biết phiên bản mới. */
  boolean sameAs(BuffetPlanView other) {
    return unversioned().equals(other.unversioned());
  }

  private BuffetPlanView unversioned() {
    var plain =
        tickets.stream().map(t -> new TicketView(t.itemId(), t.name(), t.price(), null)).toList();
    return new BuffetPlanView(
        id, name, minutes, lastOrderMinutes, categoryIds, plain, active, null);
  }

  BuffetPlanView normalized(UUID id, @Nullable Integer version) {
    return new BuffetPlanView(
        id,
        name.strip(),
        minutes,
        lastOrderMinutes,
        categoryIds.stream().distinct().sorted().toList(),
        tickets.stream()
            .map(t -> new TicketView(t.itemId(), t.name().strip(), t.price(), t.version()))
            .toList(),
        active,
        version);
  }
}
