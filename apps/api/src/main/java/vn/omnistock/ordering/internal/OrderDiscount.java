package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.OrderBenefits.VoucherTerms;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Một khoản giảm toàn đơn (phần trăm hoặc số tiền) hoặc một mặt hàng tặng ({@code lineId}).
 * Database chỉ cho sửa trạng thái và bill, nên phải {@code @DynamicUpdate}.
 */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OrderDiscount extends VersionedEntity {
  enum DiscountKind {
    MANUAL,
    VOUCHER,
    POINTS
  }

  /**
   * Giảm bao nhiêu hoặc tặng mặt hàng nào: đúng một trong {@code lineId}, {@code percent}, {@code
   * amount} có giá trị.
   *
   * @param minSubtotal bill dưới mức này thì không giảm
   * @param maxAmount nhiều nhất bao nhiêu khi giảm theo phần trăm
   * @param itemIds chỉ giảm trên các mặt hàng này; trống là cả bill
   * @param billPercent điểm trả nhiều nhất bấy nhiêu phần trăm tiền mặt hàng; trống là không giới
   *     hạn
   */
  record Terms(
      DiscountKind kind,
      @Nullable UUID lineId,
      @Nullable Integer percent,
      @Nullable Long amount,
      long minSubtotal,
      @Nullable Long maxAmount,
      @Nullable List<UUID> itemIds,
      @Nullable Integer billPercent) {
    static Terms manual(@Nullable Integer percent, @Nullable Long amount) {
      return new Terms(DiscountKind.MANUAL, null, percent, amount, 0, null, null, null);
    }

    static Terms gift(UUID lineId) {
      return new Terms(DiscountKind.MANUAL, lineId, null, null, 0, null, null, null);
    }

    static Terms voucher(VoucherTerms v) {
      boolean fixed = v.percent() == null;
      return new Terms(
          DiscountKind.VOUCHER,
          null,
          v.percent(),
          fixed ? v.amount() : null,
          v.minSubtotal(),
          fixed ? null : v.amount(),
          v.itemIds().isEmpty() ? null : v.itemIds(),
          null);
    }

    static Terms points(long points, int billPercent) {
      return new Terms(
          DiscountKind.POINTS,
          null,
          null,
          points,
          0,
          null,
          null,
          billPercent == 100 ? null : billPercent);
    }
  }

  record Why(DiscountReason reason, @Nullable String note) {}

  @Id private UUID id;
  private UUID orderId;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private DiscountKind kind;

  private @Nullable UUID lineId;
  private @Nullable Integer percent;
  private @Nullable Long amount;
  private long minSubtotal;
  private @Nullable Long maxAmount;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private @Nullable List<UUID> itemIds;

  private @Nullable Integer billPercent;

  @Enumerated(EnumType.STRING)
  private DiscountReason reason;

  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  private DiscountStatus status;

  private UUID requestedBy;
  private Instant requestedAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;
  private @Nullable UUID removedBy;
  private @Nullable Instant removedAt;

  OrderDiscount(UUID id, SalesOrder order, Terms terms, Why why, UUID requestedBy) {
    this.id = id;
    orderId = order.id();
    storeId = order.storeId();
    kind = terms.kind();
    lineId = terms.lineId();
    percent = terms.percent();
    amount = terms.amount();
    minSubtotal = terms.minSubtotal();
    maxAmount = terms.maxAmount();
    itemIds = terms.itemIds();
    billPercent = terms.billPercent();
    reason = why.reason();
    note = why.note();
    this.requestedBy = requestedBy;
    status = DiscountStatus.PENDING;
    requestedAt = Instant.now();
  }

  /**
   * Không so danh sách mặt hàng và giới hạn phần trăm: chúng chụp lúc áp, đổi giữa hai lần gửi vẫn
   * là một khoản.
   */
  boolean sameAs(UUID otherOrder, Terms terms, Why why) {
    return orderId.equals(otherOrder)
        && terms.equals(
            new Terms(
                kind,
                lineId,
                percent,
                amount,
                minSubtotal,
                maxAmount,
                terms.itemIds(),
                terms.billPercent()))
        && reason == why.reason()
        && Objects.equals(note, why.note());
  }

  boolean pending() {
    return status == DiscountStatus.PENDING;
  }

  /** Voucher hoặc điểm: chủ cửa hàng đã đặt luật trước, không xét hạn mức của người bấm. */
  boolean benefit() {
    return kind != DiscountKind.MANUAL;
  }

  boolean points() {
    return kind == DiscountKind.POINTS;
  }

  boolean covers(UUID itemId) {
    return itemIds == null || itemIds.contains(itemId);
  }

  /**
   * Số tiền giảm toàn đơn: làm tròn nửa lên về đồng, không quá {@code base}.
   *
   * @param dishes tiền mặt hàng của cả bill, để xét đơn tối thiểu
   * @param base tiền của những mặt hàng được giảm
   */
  long off(long dishes, long base) {
    if (dishes < minSubtotal) {
      return 0;
    }
    if (percent != null) {
      long off = (Math.multiplyExact(base, percent) + 50) / 100;
      return maxAmount == null ? off : Math.min(off, maxAmount);
    }
    long most = billPercent == null ? base : Math.multiplyExact(base, (long) billPercent) / 100;
    return amount == null ? 0 : Math.min(amount, most);
  }

  /** Mặt hàng tặng sang bill khác thì khoản tặng đi theo. */
  void moveTo(SalesOrder other) {
    orderId = other.id();
  }

  void decide(boolean approve, UUID by) {
    status = approve ? DiscountStatus.APPROVED : DiscountStatus.REJECTED;
    decidedBy = by;
    decidedAt = Instant.now();
  }

  void remove(UUID by) {
    status = DiscountStatus.REMOVED;
    removedBy = by;
    removedAt = Instant.now();
  }

  /** Khoản này đang làm bill giảm bao nhiêu, hoặc sẽ giảm bao nhiêu nếu được duyệt. */
  OrderView.DiscountView view(long value) {
    return new OrderView.DiscountView(id, kind, lineId, percent, value, reason, note, pending());
  }
}
