package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.MenuQuotes.Tickets;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Vé buffet của cả bàn, theo bill chính (docs/specs/DIN-9). Số phút và nhóm món chốt lúc bán vé đầu
 * tiên, nên sửa loại vé không đổi bàn đang ăn.
 */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OrderBuffet extends VersionedEntity {
  static final int MOST_EXTENDED = 120;

  @Id private UUID orderId;
  private UUID storeId;
  private UUID planId;
  private String planName;
  private @Nullable Integer minutes;
  private int lastOrderMinutes;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<UUID> categoryIds;

  /** Giá vé có tiền thấp nhất lúc bán, để tính phần thiếu. */
  private long ticketPrice;

  private Instant startedAt;
  private @Nullable Instant endsAt;
  private int extendedMinutes;

  /** Số khách cao nhất từng ghi; bớt số khách không làm số này giảm. */
  private int mostGuests;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<UUID> sellers;

  /** Đã hủy hết vé, hoặc đã theo bàn khác. */
  private @Nullable Instant droppedAt;

  @SuppressWarnings("NullAway.Init") // start hoặc follow điền nốt trước khi save
  OrderBuffet(UUID orderId, UUID storeId) {
    this.orderId = orderId;
    this.storeId = storeId;
  }

  void start(UUID plan, Tickets of, int guests, UUID seller) {
    describe(plan, of);
    minutes = of.minutes();
    startedAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
    endsAt = minutes == null ? null : startedAt.plus(minutes, ChronoUnit.MINUTES);
    extendedMinutes = 0;
    mostGuests = guests;
    sellers = List.of(seller);
    droppedAt = null;
  }

  /** Sang loại vé khác, giữ nguyên lúc bắt đầu và số phút đã thêm. */
  void change(UUID plan, Tickets of, UUID seller) {
    describe(plan, of);
    var before = minutes;
    minutes = of.minutes();
    if (minutes == null) {
      endsAt = null;
    } else {
      endsAt =
          endsAt == null || before == null
              ? startedAt.plus(minutes + extendedMinutes, ChronoUnit.MINUTES)
              : endsAt.plus(minutes - before, ChronoUnit.MINUTES);
    }
    soldBy(seller);
  }

  private void describe(UUID plan, Tickets of) {
    planId = plan;
    planName = of.plan();
    lastOrderMinutes = of.lastOrderMinutes();
    categoryIds = of.categoryIds().stream().sorted().toList();
    ticketPrice = of.cheapest();
  }

  void soldBy(UUID seller) {
    sellers = Stream.concat(sellers.stream(), Stream.of(seller)).distinct().toList();
  }

  void seat(int guests) {
    mostGuests = Math.max(mostGuests, guests);
  }

  /** Đã hết giờ rồi mới thêm thì tính từ lúc này, để khách gọi lại được. */
  void extend(int more, Instant now) {
    if (endsAt == null) {
      throw BusinessException.conflict("NO_TIME_LIMIT", planName + " không giới hạn giờ");
    }
    if (extendedMinutes + more > MOST_EXTENDED) {
      throw BusinessException.conflict(
          "TOO_LONG",
          "Mỗi bàn thêm tối đa %d phút, đã thêm %d".formatted(MOST_EXTENDED, extendedMinutes));
    }
    extendedMinutes += more;
    endsAt = (endsAt.isAfter(now) ? endsAt : now).plus(more, ChronoUnit.MINUTES);
  }

  /** Vé và giờ của bàn {@code other} đi theo khách sang bàn này. */
  void follow(OrderBuffet other, int guests) {
    planId = other.planId;
    planName = other.planName;
    minutes = other.minutes;
    lastOrderMinutes = other.lastOrderMinutes;
    categoryIds = List.copyOf(other.categoryIds);
    ticketPrice = other.ticketPrice;
    startedAt = other.startedAt;
    endsAt = other.endsAt;
    extendedMinutes = other.extendedMinutes;
    mostGuests = guests;
    sellers = List.copyOf(other.sellers);
    droppedAt = null;
  }

  /** Bàn cùng loại vé vào chung: hết giờ theo bàn sớm hơn. */
  void absorb(OrderBuffet other, int guests) {
    if (other.endsAt != null && (endsAt == null || other.endsAt.isBefore(endsAt))) {
      startedAt = other.startedAt;
      endsAt = other.endsAt;
      minutes = other.minutes;
      lastOrderMinutes = other.lastOrderMinutes;
      extendedMinutes = other.extendedMinutes;
    }
    categoryIds =
        Stream.concat(categoryIds.stream(), other.categoryIds.stream())
            .distinct()
            .sorted()
            .toList();
    ticketPrice = Math.min(ticketPrice, other.ticketPrice);
    mostGuests += guests;
    sellers = Stream.concat(sellers.stream(), other.sellers.stream()).distinct().toList();
  }

  void left(int guests) {
    mostGuests = Math.max(0, mostGuests - guests);
  }

  void drop() {
    droppedAt = Instant.now();
  }

  boolean running() {
    return droppedAt == null;
  }

  @Nullable Instant lastOrderAt() {
    return endsAt == null ? null : endsAt.minus(lastOrderMinutes, ChronoUnit.MINUTES);
  }

  /** Đúng giờ ngừng nhận món là đã ngừng. */
  static boolean taking(@Nullable Instant endsAt, int lastOrderMinutes, Instant at) {
    return endsAt == null || at.isBefore(endsAt.minus(lastOrderMinutes, ChronoUnit.MINUTES));
  }

  MenuQuotes.Buffet terms(Instant at) {
    return new Terms(planId, categoryIds, endsAt, lastOrderMinutes).terms(at);
  }

  /** Phần cần để báo giá, đọc không khóa và không giữ entity lại. */
  record Terms(
      UUID planId, List<UUID> categoryIds, @Nullable Instant endsAt, int lastOrderMinutes) {
    MenuQuotes.Buffet terms(Instant at) {
      return new MenuQuotes.Buffet(
          planId, Set.copyOf(categoryIds), taking(endsAt, lastOrderMinutes, at));
    }
  }
}
