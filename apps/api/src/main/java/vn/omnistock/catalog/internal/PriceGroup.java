package vn.omnistock.catalog.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import vn.omnistock.catalog.internal.PriceGroupView.GroupPrice;
import vn.omnistock.tenancy.VersionedEntity;

/** Nghĩa từng trường ở {@link PriceGroupView}. */
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PriceGroup extends VersionedEntity implements Editable<PriceGroupView> {
  @Id private UUID id;
  private String name;
  private int percent;
  private boolean active;

  @Column(updatable = false)
  private Instant createdAt;

  @ElementCollection
  @CollectionTable(name = "price_group_item", joinColumns = @JoinColumn(name = "group_id"))
  @MapKeyColumn(name = "item_id")
  @Column(name = "price")
  private Map<UUID, Long> prices = new HashMap<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  PriceGroup(UUID id) {
    this.id = id;
    createdAt = Instant.now();
  }

  @Override
  public PriceGroupView view() {
    return new PriceGroupView(
        id,
        name,
        percent,
        prices.entrySet().stream()
            .map(e -> new GroupPrice(e.getKey(), e.getValue()))
            .sorted(Comparator.comparing(GroupPrice::itemId))
            .toList(),
        active,
        version());
  }

  @Override
  public void apply(PriceGroupView wanted) {
    name = wanted.name();
    percent = wanted.percent();
    active = wanted.active();
    var next =
        wanted.prices().stream().collect(Collectors.toMap(GroupPrice::itemId, GroupPrice::price));
    prices.keySet().retainAll(next.keySet());
    prices.putAll(next);
  }
}
