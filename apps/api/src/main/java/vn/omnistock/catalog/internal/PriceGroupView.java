package vn.omnistock.catalog.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Một nhóm giá (docs/specs/CAT-11). {@code percent}: bớt chung so với giá thường. {@code prices}:
 * mặt hàng có giá riêng, không theo phần trăm.
 */
record PriceGroupView(
    UUID id,
    @NotBlank @Size(max = 40) String name,
    @NotNull @Min(0) @Max(50) Integer percent,
    @NotNull @Size(max = 500) List<@NotNull @Valid GroupPrice> prices,
    @NotNull Boolean active,
    @Nullable Integer version)
    implements Editable.View<PriceGroupView> {

  record GroupPrice(@NotNull UUID itemId, @NotNull @Min(0) @Max(Menu.MAX_PRICE) Long price) {}

  @AssertTrue(message = "mỗi mặt hàng chỉ có một giá trong nhóm")
  boolean isEachItemOnce() {
    return prices == null
        || prices.stream().map(p -> p == null ? null : p.itemId()).distinct().count()
            == prices.size();
  }

  @Override
  public PriceGroupView normalized(UUID id, @Nullable Integer version) {
    return new PriceGroupView(
        id,
        name.strip(),
        percent,
        prices.stream().sorted(Comparator.comparing(GroupPrice::itemId)).toList(),
        active,
        version);
  }

  /** {@code usual}: giá thường, trước mọi lịch giảm giá. */
  long price(UUID itemId, long usual) {
    return prices.stream()
        .filter(p -> p.itemId().equals(itemId))
        .findFirst()
        .map(GroupPrice::price)
        .orElseGet(() -> usual * (100 - percent) / 100);
  }
}
