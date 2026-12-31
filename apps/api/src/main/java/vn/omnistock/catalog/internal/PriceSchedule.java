package vn.omnistock.catalog.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Nghĩa từng trường ở {@link PriceScheduleView}. */
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PriceSchedule extends VersionedEntity implements Editable<PriceScheduleView> {
  @Id private UUID id;
  private @Nullable UUID storeId;
  private String name;
  private @Nullable Integer percent;
  private @Nullable Long amount;
  private @Nullable Long fixedPrice;
  private @Nullable LocalDate startsOn;
  private @Nullable LocalDate endsOn;
  private @Nullable LocalTime fromTime;
  private @Nullable LocalTime toTime;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<Integer> days;

  private boolean online;
  private boolean tableTime;
  private boolean active;

  @Column(updatable = false)
  private Instant createdAt;

  @ElementCollection
  @CollectionTable(
      name = "price_schedule_category",
      joinColumns = @JoinColumn(name = "schedule_id"))
  @Column(name = "category_id")
  private Set<UUID> categoryIds = new HashSet<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  PriceSchedule(UUID id) {
    this.id = id;
    createdAt = Instant.now();
  }

  @Override
  public PriceScheduleView view() {
    return new PriceScheduleView(
        id,
        name,
        percent,
        amount,
        fixedPrice,
        categoryIds.stream().sorted().toList(),
        storeId,
        startsOn,
        endsOn,
        fromTime == null ? null : fromTime.toString(),
        toTime == null ? null : toTime.toString(),
        List.copyOf(days),
        online,
        tableTime,
        active,
        version());
  }

  @Override
  public void apply(PriceScheduleView wanted) {
    name = wanted.name();
    percent = wanted.percent();
    amount = wanted.amount();
    fixedPrice = wanted.fixedPrice();
    storeId = wanted.storeId();
    startsOn = wanted.startsOn();
    endsOn = wanted.endsOn();
    var from = wanted.from();
    var to = wanted.to();
    fromTime = from == null ? null : LocalTime.parse(from);
    toTime = to == null ? null : LocalTime.parse(to);
    days = wanted.days();
    online = wanted.online();
    tableTime = Boolean.TRUE.equals(wanted.tableTime());
    active = wanted.active();
    categoryIds.retainAll(wanted.categoryIds());
    categoryIds.addAll(wanted.categoryIds());
  }
}
