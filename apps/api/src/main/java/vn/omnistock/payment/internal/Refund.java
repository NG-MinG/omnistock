package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.VersionedEntity;

/** Hoàn một phần hoặc toàn bộ một lần thu. Tiền ra từ ca của người xin, khi được duyệt. */
@Entity
@DynamicUpdate // database chỉ cho sửa các cột duyệt
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Refund extends VersionedEntity {
  /** Hai phần của số hoàn mà khách không cầm về bằng tiền mặt. */
  record Split(long roundedOff, long toDebt) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private UUID paymentId;
  private UUID shiftId;

  /** Thuộc phiếu trả hàng này, và được duyệt cùng phiếu. */
  private @Nullable UUID returnId;

  private long amount;

  /** Phần lẻ đã bớt lúc thu: tiền ra khỏi két là {@code amount - roundedOff}. */
  private long roundedOff;

  /** Phần trừ vào nợ của khách, hoặc vào tiền sàn còn nợ cửa hàng, nên không ra khỏi két. */
  private long toDebt;

  private String reason;

  @Enumerated(EnumType.STRING)
  private ApprovalStatus status;

  private UUID requestedBy;
  private Instant requestedAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;

  Refund(
      UUID id,
      Payment payment,
      CashShift shift,
      long amount,
      Split split,
      String reason,
      UUID requestedBy) {
    this.id = id;
    storeId = payment.storeId();
    orderId = payment.orderId();
    paymentId = payment.id();
    shiftId = shift.id();
    this.amount = amount;
    roundedOff = split.roundedOff();
    toDebt = split.toDebt();
    this.reason = reason;
    this.requestedBy = requestedBy;
    status = ApprovalStatus.PENDING;
    requestedAt = Instant.now();
  }

  static Refund forReturn(
      UUID returnId, Payment payment, CashShift shift, long amount, Split split, UUID requestedBy) {
    var refund =
        new Refund(UUID.randomUUID(), payment, shift, amount, split, "Trả hàng", requestedBy);
    refund.returnId = returnId;
    return refund;
  }

  long cash() {
    return amount - roundedOff - toDebt;
  }

  void decide(ApprovalStatus decision, UUID by) {
    status = decision;
    decidedBy = by;
    decidedAt = Instant.now();
  }

  Payment.RefundView view() {
    return new Payment.RefundView(id, amount, roundedOff, toDebt, reason, status);
  }
}
