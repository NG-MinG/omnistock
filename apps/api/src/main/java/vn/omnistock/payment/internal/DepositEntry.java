package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Một dòng sổ cọc, chỉ ghi thêm. Dương là nhận vào, âm là bớt số đang giữ. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class DepositEntry extends TenantEntity {
  enum DepositStep {
    TAKEN,
    /** Trừ vào một bill. */
    USED,
    /** Trả lại khách, tính ngay từ lúc xin. */
    RETURNED,
    /** Lần xin trả bị từ chối. */
    RESTORED,
    /** Khách bỏ, cửa hàng giữ. */
    KEPT
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID storeId;
  private UUID depositId;

  @Enumerated(EnumType.STRING)
  private DepositStep kind;

  private long amount;
  private UUID sourceId;
  private @Nullable UUID orderId;
  private @Nullable String note;
  private UUID actorId;
  private Instant at;

  DepositEntry(Deposit deposit, DepositStep kind, long amount, UUID sourceId, UUID actorId) {
    storeId = deposit.storeId();
    depositId = deposit.id();
    this.kind = kind;
    this.amount = amount;
    this.sourceId = sourceId;
    this.actorId = actorId;
    at = Instant.now();
  }

  static DepositEntry used(Deposit deposit, Payment payment) {
    var entry =
        new DepositEntry(
            deposit, DepositStep.USED, -payment.amount(), payment.id(), payment.createdBy());
    entry.orderId = payment.orderId();
    return entry;
  }

  static DepositEntry kept(Deposit deposit, long amount, String reason, UUID actorId) {
    var entry = new DepositEntry(deposit, DepositStep.KEPT, -amount, UUID.randomUUID(), actorId);
    entry.note = reason;
    return entry;
  }
}
