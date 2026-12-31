package vn.omnistock.catalog.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Loại vé buffet. Vé của loại này là món trong nhóm có cùng ID với loại vé, nên giá theo cửa hàng
 * và theo lịch dùng lại nguyên cách của thực đơn. Nghĩa từng trường ở {@link BuffetPlanView}.
 */
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BuffetPlan extends VersionedEntity {
  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private String name;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer minutes;

  @Getter(AccessLevel.PACKAGE)
  private int lastOrderMinutes;

  @Getter(AccessLevel.PACKAGE)
  private boolean active;

  @Column(updatable = false)
  private Instant createdAt;

  private Instant updatedAt;

  @ElementCollection
  @CollectionTable(name = "buffet_plan_category", joinColumns = @JoinColumn(name = "plan_id"))
  @Column(name = "category_id")
  private Set<UUID> categoryIds = new HashSet<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  BuffetPlan(UUID id) {
    this.id = id;
    createdAt = Instant.now();
  }

  List<UUID> categoryIds() {
    return categoryIds.stream().sorted().toList();
  }

  BuffetPlanView view(List<Item> tickets) {
    return new BuffetPlanView(
        id,
        name,
        minutes,
        lastOrderMinutes,
        categoryIds(),
        tickets.stream()
            .map(t -> new BuffetPlanView.TicketView(t.id(), t.name(), t.price(), t.version()))
            .toList(),
        active,
        version());
  }

  /** {@code updatedAt} luôn đổi, nên sửa riêng danh sách vé cũng tăng phiên bản. */
  void apply(BuffetPlanView wanted) {
    name = wanted.name();
    minutes = wanted.minutes();
    lastOrderMinutes = wanted.lastOrderMinutes();
    active = wanted.active();
    categoryIds.retainAll(wanted.categoryIds());
    categoryIds.addAll(wanted.categoryIds());
    updatedAt = Instant.now();
  }
}
