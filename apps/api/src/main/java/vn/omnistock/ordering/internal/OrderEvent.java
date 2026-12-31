package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Diễn biến từng đơn, chỉ ghi thêm. Nguồn cho luật cảnh báo và tranh chấp với khách. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OrderEvent extends TenantEntity {
  enum Kind {
    OPENED,
    ROUND_SENT,
    LINE_STATUS,
    LINE_SPLIT,
    CANCEL_REQUESTED,
    CANCEL_APPLIED,
    CANCEL_APPROVED,
    CANCEL_REJECTED,
    DISCOUNT_REQUESTED,
    DISCOUNT_APPROVED,
    DISCOUNT_REJECTED,
    DISCOUNT_REMOVED,
    MOVED,
    BILL_MOVED,
    BILL_PRINTED,
    PAID,
    REFUNDED,
    CLOSED
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID orderId;
  private @Nullable UUID lineId;

  /** Null: khách tự gọi. */
  private @Nullable UUID actorId;

  @Enumerated(EnumType.STRING)
  private Kind kind;

  private @Nullable String fromValue;
  private @Nullable String toValue;
  private Instant occurredAt;

  OrderEvent(
      Kind kind,
      @Nullable UUID actorId,
      UUID orderId,
      @Nullable UUID lineId,
      @Nullable Object from,
      @Nullable Object to) {
    this.kind = kind;
    this.actorId = actorId;
    this.orderId = orderId;
    this.lineId = lineId;
    fromValue = from == null ? null : from.toString();
    toValue = to == null ? null : to.toString();
    occurredAt = Instant.now();
  }
}
