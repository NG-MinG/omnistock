package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lần cửa hàng đóng tiền thuê Omnistock. Không sửa; ghi nhầm thì hủy rồi ghi dòng khác. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PlanTerm extends VersionedEntity {
  /** Phần người vận hành nhập. Hạn mức trống là không giới hạn. */
  record Details(
      String planName,
      LocalDate endsOn,
      @Nullable Integer maxStores,
      @Nullable Integer maxStaff,
      long paidAmount,
      @Nullable String note) {}

  @Id
  @Column(updatable = false)
  private UUID id;

  @Column(updatable = false)
  private String planName;

  @Column(updatable = false)
  private LocalDate endsOn;

  @Column(updatable = false)
  private @Nullable Integer maxStores;

  @Column(updatable = false)
  private @Nullable Integer maxStaff;

  @Column(updatable = false)
  private long paidAmount;

  @Column(updatable = false)
  private @Nullable String note;

  @Column(updatable = false)
  private UUID createdBy;

  @Column(updatable = false)
  private Instant createdAt;

  private @Nullable UUID voidedBy;
  private @Nullable Instant voidedAt;
  private @Nullable String voidReason;

  PlanTerm(UUID id, Details details, UUID createdBy, Instant createdAt) {
    this.id = id;
    this.planName = details.planName();
    this.endsOn = details.endsOn();
    this.maxStores = details.maxStores();
    this.maxStaff = details.maxStaff();
    this.paidAmount = details.paidAmount();
    this.note = details.note();
    this.createdBy = createdBy;
    this.createdAt = createdAt;
  }

  Details details() {
    return new Details(planName, endsOn, maxStores, maxStaff, paidAmount, note);
  }

  boolean voided() {
    return voidedAt != null;
  }

  void voidBy(UUID person, String reason, Instant now) {
    voidedBy = person;
    voidReason = reason;
    voidedAt = now;
  }
}
