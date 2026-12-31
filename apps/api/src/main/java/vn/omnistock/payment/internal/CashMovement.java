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

/** Tiền vào ra ngăn không phải do bán hàng: thu khác, chi khác, nộp két. */
@Entity
@DynamicUpdate // database chỉ cho sửa các cột duyệt
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CashMovement extends VersionedEntity {
  enum Kind {
    PAY_IN,
    PAY_OUT,
    SAFE_DROP,
    /** Khách trả nợ. Có hiệu lực ngay, vì khách đã đưa tiền. */
    DEBT_PAID,
    /** Nhận cọc. Có hiệu lực ngay, vì khách đã đưa tiền. */
    DEPOSIT_IN,
    /** Trả lại cọc. */
    DEPOSIT_OUT
  }

  @Id private UUID id;
  private UUID storeId;
  private UUID shiftId;

  @Enumerated(EnumType.STRING)
  private Kind kind;

  private long amount;
  private String reason;

  /** Trả tiền cho ai, chỉ với {@link Kind#PAY_OUT}. */
  private @Nullable UUID supplierId;

  /** Khách nào trả, chỉ với {@link Kind#DEBT_PAID}. */
  private @Nullable UUID customerId;

  /** Khoản cọc nào, chỉ với {@link Kind#DEPOSIT_IN} và {@link Kind#DEPOSIT_OUT}. */
  private @Nullable UUID depositId;

  @Enumerated(EnumType.STRING)
  private ApprovalStatus status;

  private UUID createdBy;
  private Instant createdAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;

  CashMovement(
      UUID id,
      CashShift shift,
      Kind kind,
      long amount,
      String reason,
      @Nullable UUID supplierId,
      UUID createdBy) {
    this.id = id;
    storeId = shift.storeId();
    shiftId = shift.id();
    this.kind = kind;
    this.amount = amount;
    this.reason = reason;
    this.supplierId = supplierId;
    this.createdBy = createdBy;
    status = ApprovalStatus.PENDING;
    createdAt = Instant.now();
  }

  static CashMovement debtPaid(
      UUID id, CashShift shift, long amount, UUID customerId, UUID createdBy) {
    var movement =
        new CashMovement(id, shift, Kind.DEBT_PAID, amount, "Khách trả nợ", null, createdBy);
    movement.customerId = customerId;
    movement.decide(ApprovalStatus.APPROVED, createdBy);
    return movement;
  }

  static CashMovement depositTaken(
      UUID id, CashShift shift, long amount, UUID depositId, UUID createdBy) {
    var movement =
        new CashMovement(id, shift, Kind.DEPOSIT_IN, amount, "Khách đặt cọc", null, createdBy);
    movement.depositId = depositId;
    movement.decide(ApprovalStatus.APPROVED, createdBy);
    return movement;
  }

  static CashMovement depositReturned(
      UUID id, CashShift shift, long amount, String reason, UUID depositId, UUID createdBy) {
    var movement = new CashMovement(id, shift, Kind.DEPOSIT_OUT, amount, reason, null, createdBy);
    movement.depositId = depositId;
    return movement;
  }

  /** Trong mức chủ cửa hàng cho tự chi: có hiệu lực đúng lúc ghi, không ai duyệt. */
  void allow() {
    status = ApprovalStatus.APPROVED;
    decidedBy = createdBy;
    decidedAt = createdAt;
  }

  boolean allowed() {
    return kind == Kind.PAY_OUT && createdAt.equals(decidedAt);
  }

  void decide(ApprovalStatus decision, UUID by) {
    status = decision;
    decidedBy = by;
    decidedAt = Instant.now();
  }

  ShiftView.MovementView view(@Nullable String customer) {
    return new ShiftView.MovementView(
        id, kind, amount, reason, customer, status, allowed(), createdAt);
  }
}
