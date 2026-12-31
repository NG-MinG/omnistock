package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.PointFormula.Result;
import vn.omnistock.tenancy.TenantEntity;

/** Một dòng sổ điểm, chỉ ghi thêm. Dương là thêm điểm, âm là bớt. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PointEntry extends TenantEntity {
  enum PointKind {
    EARNED,
    USED,
    /** Trả lại điểm đã dùng: bỏ khỏi bill, bill không dùng hết, hoặc hàng được trả. */
    GIVEN_BACK,
    /** Thu lại điểm đã tích vì khách được hoàn tiền. */
    TAKEN_BACK,
    EXPIRED,
    ADJUSTED
  }

  /** {@code sourceId}: bill, khoản giảm, lần hoàn hoặc lần chỉnh; mỗi việc chỉ ghi một lần. */
  record Source(
      UUID sourceId, @Nullable UUID storeId, @Nullable UUID orderId, @Nullable String note) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID customerId;
  private @Nullable UUID storeId;

  @Enumerated(EnumType.STRING)
  private PointKind kind;

  private long points;
  private long spent;

  /** Chỉ có ở bill đóng trước CRM-6; bill sau chụp từng mặt hàng ở {@link PointEntryLine}. */
  private @Nullable Integer percent;

  private @Nullable Long minBill;
  private @Nullable Long maxPoints;
  private @Nullable LocalDate expiresOn;
  private UUID sourceId;
  private @Nullable UUID orderId;
  private @Nullable String note;
  private UUID actorId;
  private Instant at;
  private LocalDate businessDate;

  /**
   * @param months hạn của điểm được thêm, tính từ hôm nay. Điểm trả lại thì giữ hạn cũ: xem {@code
   *     PointEntryRepository.Totals}
   */
  PointEntry(
      UUID customerId, PointKind kind, long points, Source source, int months, UUID actorId) {
    this.customerId = customerId;
    this.kind = kind;
    this.points = points;
    sourceId = source.sourceId();
    storeId = source.storeId();
    orderId = source.orderId();
    note = source.note();
    this.actorId = actorId;
    at = Instant.now();
    businessDate = BusinessDay.of(at);
    expiresOn = points > 0 && kind != PointKind.GIVEN_BACK ? businessDate.plusMonths(months) : null;
  }

  static PointEntry earned(
      UUID customerId, Result result, PointLimits limits, Source source, int months, UUID actorId) {
    var entry =
        new PointEntry(customerId, PointKind.EARNED, result.points(), source, months, actorId);
    entry.spent = result.spent();
    entry.minBill = limits.minBill();
    entry.maxPoints = limits.maxPoints();
    return entry;
  }

  static PointEntry takenBack(
      UUID customerId, long points, long spent, Source source, UUID actorId) {
    var entry = new PointEntry(customerId, PointKind.TAKEN_BACK, points, source, 0, actorId);
    entry.spent = spent;
    return entry;
  }

  /** Có phần chụp công thức từng mặt hàng. */
  boolean explained() {
    return minBill != null;
  }

  static long points(long spent, int percent) {
    return Math.multiplyExact(spent, (long) percent) / 100;
  }

  boolean sameAs(UUID customer, long wanted, String reason) {
    return customerId.equals(customer) && points == wanted && Objects.equals(note, reason);
  }
}
