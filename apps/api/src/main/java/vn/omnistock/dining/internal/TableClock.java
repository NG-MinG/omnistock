package vn.omnistock.dining.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.TimePricing.Rate;
import vn.omnistock.tenancy.VersionedEntity;

/** Một đoạn giờ tính tiền ở một bàn. Cách tính: docs/specs/DIN-5-tinh-gio. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class TableClock extends VersionedEntity {
  /**
   * @param minutes số phút tính tiền, sau khi làm tròn
   * @param amount còn chạy thì chỉ là tạm tính
   * @param parts số phút ở từng giá, theo thứ tự thời gian
   * @param resumable khách chưa về thì chạy tiếp được
   */
  record ClockView(
      UUID id,
      UUID sessionId,
      String tableName,
      long hourlyRate,
      int minuteStep,
      Instant startedAt,
      @Nullable Instant stoppedAt,
      int minutes,
      long amount,
      List<TimePart> parts,
      boolean resumable) {}

  /** Số phút tính theo một mức giá. */
  record TimePart(int minutes, long hourlyRate) {}

  record Cost(int minutes, long amount) {
    static final Cost FREE = new Cost(0, 0);
  }

  @Id private UUID id;
  private UUID storeId;
  private UUID sessionId;
  private UUID tableId;
  private long hourlyRate;
  private int minuteStep;

  /** Các mốc giá chụp lúc bắt đầu (docs/specs/DIN-6). Rỗng: luôn là {@code hourlyRate}. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(updatable = false)
  private List<Rate> rates;

  private Instant startedAt;
  private @Nullable Instant stoppedAt;
  private @Nullable UUID stoppedBy;

  /** Đoạn bị cắt vì khách sang bàn khác giá: tính đúng số phút, không làm tròn lên. */
  private boolean exact;

  private int minutes;
  private long amount;

  /** Bill nhận tiền; có thể đã dồn sang bill khác. */
  private @Nullable UUID orderId;

  TableClock(DiningTable table, UUID sessionId, Instant startedAt, List<Rate> rates) {
    this(
        table.storeId(),
        sessionId,
        table.id(),
        table.hourlyRate(),
        table.minuteStep(),
        startedAt,
        rates);
  }

  private TableClock(
      UUID storeId,
      UUID sessionId,
      UUID tableId,
      long hourlyRate,
      int minuteStep,
      Instant startedAt,
      List<Rate> rates) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.sessionId = sessionId;
    this.tableId = tableId;
    this.hourlyRate = hourlyRate;
    this.minuteStep = minuteStep;
    this.startedAt = startedAt;
    this.rates = List.copyOf(rates);
  }

  /** Lượt mới từ bây giờ, cùng bàn cùng giá, khi lượt này đã thu tiền. */
  TableClock again() {
    return new TableClock(
        storeId, sessionId, tableId, hourlyRate, minuteStep, Instant.now(), rates);
  }

  boolean running() {
    return stoppedAt == null;
  }

  boolean sameTerms(DiningTable table) {
    return hourlyRate == table.hourlyRate() && minuteStep == table.minuteStep();
  }

  void moveTo(DiningTable table) {
    tableId = table.id();
  }

  Cost costUntil(Instant end) {
    return cost(end, exact);
  }

  private Cost cost(Instant end, boolean noRounding) {
    var sat = Duration.between(startedAt, end);
    if (!sat.isPositive()) {
      return Cost.FREE;
    }
    int whole = Math.toIntExact(sat.toMinutes());
    int billed = noRounding ? whole : Math.max(1, Math.ceilDiv(whole, minuteStep)) * minuteStep;
    long total = parts(whole, billed).stream().mapToLong(p -> p.hourlyRate() * p.minutes()).sum();
    return new Cost(billed, total / 60);
  }

  /** Phần làm tròn lên theo giá của phút cuối khách đã ngồi. */
  private List<TimePart> parts(int sat, int billed) {
    var parts = new ArrayList<TimePart>();
    int done = 0;
    while (done < billed) {
      long rate = rateAt(startedAt.plus(Duration.ofMinutes(done)));
      int until = done + 1;
      while (until < sat && rateAt(startedAt.plus(Duration.ofMinutes(until))) == rate) {
        until++;
      }
      if (until >= sat) {
        until = billed;
      }
      parts.add(new TimePart(until - done, rate));
      done = until;
    }
    return parts;
  }

  long rateAt(Instant time) {
    long rate = rates.isEmpty() ? hourlyRate : rates.getFirst().hourlyRate();
    for (var next : rates) {
      if (next.at().isAfter(time)) {
        break;
      }
      rate = next.hourlyRate();
    }
    return rate;
  }

  /** Lúc giá đổi kế tiếp sau {@code time}. */
  Optional<Rate> nextRate(Instant time) {
    return rates.stream().filter(r -> r.at().isAfter(time)).findFirst();
  }

  /** {@code moved}: khách sang bàn khác giá nên đoạn này không làm tròn lên. */
  Cost stop(UUID by, UUID billId, boolean moved, boolean free) {
    var now = Instant.now();
    exact = moved;
    stoppedBy = by;
    return charge(now, free ? Cost.FREE : cost(now, moved), billId);
  }

  Cost endAt(Instant end, UUID by, UUID billId) {
    stoppedBy = by;
    return charge(end, costUntil(end), billId);
  }

  private Cost charge(Instant end, Cost cost, UUID billId) {
    stoppedAt = end;
    minutes = cost.minutes();
    amount = cost.amount();
    orderId = billId;
    return cost;
  }

  /** Dừng rồi mà bàn còn mở thêm ít nhất {@code after}. */
  boolean stoppedBefore(Instant closedAt, Duration after) {
    return stoppedAt != null && Duration.between(stoppedAt, closedAt).compareTo(after) >= 0;
  }

  /** Tiền giờ của khoảng từ lúc dừng tới {@code closedAt}, theo giá của từng phút. */
  long missedUntil(Instant closedAt) {
    if (stoppedAt == null) {
      return 0;
    }
    long total = 0;
    var last = closedAt.minus(Duration.ofMinutes(1));
    for (var at = stoppedAt; !at.isAfter(last); at = at.plus(Duration.ofMinutes(1))) {
      total += rateAt(at);
    }
    return total / 60;
  }

  void resume() {
    stoppedAt = null;
    stoppedBy = null;
    orderId = null;
    minutes = 0;
    amount = 0;
  }

  private int satMinutes() {
    var end = stoppedAt == null ? Instant.now() : stoppedAt;
    return Math.toIntExact(Math.max(0, Duration.between(startedAt, end).toMinutes()));
  }

  ClockView view(String tableName, boolean resumable) {
    var cost = stoppedAt == null ? costUntil(Instant.now()) : new Cost(minutes, amount);
    return new ClockView(
        id,
        sessionId,
        tableName,
        hourlyRate,
        minuteStep,
        startedAt,
        stoppedAt,
        cost.minutes(),
        cost.amount(),
        parts(satMinutes(), cost.minutes()),
        resumable);
  }
}
