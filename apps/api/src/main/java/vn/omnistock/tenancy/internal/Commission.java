package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Hoa hồng của đại lý từ một lần cửa hàng đóng tiền. Trạng thái do khung nhìn trong database suy
 * ra.
 */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Commission extends VersionedEntity {
  static final int HOLD_DAYS = 45;

  @Id
  @Column(updatable = false)
  private UUID termId;

  @Column(updatable = false)
  private UUID partnerId;

  @Column(updatable = false)
  private int percent;

  @Column(updatable = false)
  private long paidAmount;

  @Column(updatable = false)
  private long amount;

  @Column(updatable = false)
  private LocalDate earnedOn;

  @Column(updatable = false)
  private LocalDate releasesOn;

  @Column(updatable = false)
  private Instant createdAt;

  private @Nullable Instant voidedAt;

  Commission(PlanTerm term, UUID partnerId, int percent, LocalDate today) {
    this.termId = term.id();
    this.partnerId = partnerId;
    this.percent = percent;
    this.paidAmount = term.paidAmount();
    this.amount = on(term.paidAmount(), percent);
    this.earnedOn = today;
    this.releasesOn = today.plusDays(HOLD_DAYS);
    this.createdAt = term.createdAt();
  }

  /** Tròn xuống đồng. */
  static long on(long paidAmount, int percent) {
    return Math.multiplyExact(paidAmount, percent) / 100;
  }

  void voidAt(Instant now) {
    voidedAt = now;
  }
}
