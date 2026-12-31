package vn.omnistock.catalog.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@Table(name = "menu_category")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Category extends VersionedEntity implements Editable<Menu.CategoryView> {
  @Id private UUID id;
  private String name;
  private int position;
  private boolean active;
  private @Nullable LocalTime serveFrom;
  private @Nullable LocalTime serveTo;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private @Nullable List<Integer> serveDays;

  /** Nơi làm món của nhóm này. Trống là không chia. */
  private @Nullable String station;

  /** Bàn không có vé buffet đúng loại thì không gọi được (docs/specs/DIN-9). */
  private boolean ticketOnly;

  private Instant updatedAt;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  Category(UUID id) {
    this.id = id;
  }

  @Override
  public Menu.CategoryView view() {
    return new Menu.CategoryView(
        id, name, position, active, hours(), station, ticketOnly, version());
  }

  private Menu.@Nullable Hours hours() {
    return serveFrom == null || serveTo == null || serveDays == null
        ? null
        : new Menu.Hours(serveFrom.toString(), serveTo.toString(), List.copyOf(serveDays));
  }

  @Override
  public void apply(Menu.CategoryView wanted) {
    name = wanted.name();
    position = wanted.position();
    active = wanted.active();
    var hours = wanted.hours();
    serveFrom = hours == null ? null : LocalTime.parse(hours.from());
    serveTo = hours == null ? null : LocalTime.parse(hours.to());
    serveDays = hours == null ? null : hours.days();
    station = wanted.station();
    ticketOnly = Boolean.TRUE.equals(wanted.ticketOnly());
    updatedAt = Instant.now();
  }
}
