package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.VersionedEntity;

/** Xin hủy cả một dòng. Xin hủy một phần thì dòng đã được tách trước. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CancelRequest extends VersionedEntity {
  @Id private UUID id;
  private UUID orderId;
  private UUID storeId;
  private UUID lineId;

  @Enumerated(EnumType.STRING)
  private CancelReason reason;

  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  private ApprovalStatus status;

  private UUID requestedBy;
  private Instant requestedAt;

  /** Người xin đã hủy trước vì không ai trả lời; vẫn chờ quản lý xem lại. */
  private @Nullable Instant appliedAt;

  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;

  CancelRequest(
      UUID id,
      SalesOrder order,
      UUID lineId,
      CancelReason reason,
      @Nullable String note,
      UUID requestedBy) {
    this.id = id;
    orderId = order.id();
    storeId = order.storeId();
    this.lineId = lineId;
    this.reason = reason;
    this.note = note;
    this.requestedBy = requestedBy;
    status = ApprovalStatus.PENDING;
    requestedAt = Instant.now();
  }

  boolean sameAs(UUID otherLine, CancelReason otherReason, @Nullable String otherNote) {
    return lineId.equals(otherLine) && reason == otherReason && Objects.equals(note, otherNote);
  }

  void apply() {
    appliedAt = Instant.now();
  }

  void decide(ApprovalStatus decision, UUID by) {
    status = decision;
    decidedBy = by;
    decidedAt = Instant.now();
  }

  /**
   * @param appliesFrom từ lúc này người xin được hủy trước; trống là phải chờ duyệt
   */
  OrderView.PendingCancel view(@Nullable Instant appliesFrom) {
    return new OrderView.PendingCancel(id, reason, note, requestedBy, appliesFrom);
  }
}
