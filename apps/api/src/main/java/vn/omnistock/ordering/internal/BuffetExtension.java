package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần thêm giờ ăn, để gửi lại không thêm hai lần. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BuffetExtension extends TenantEntity {
  @Id private UUID id;
  private UUID orderId;
  private int minutes;
  private String reason;
  private UUID addedBy;
  private Instant addedAt;

  BuffetExtension(UUID id, UUID orderId, int minutes, String reason, UUID addedBy) {
    this.id = id;
    this.orderId = orderId;
    this.minutes = minutes;
    this.reason = reason;
    this.addedBy = addedBy;
    addedAt = Instant.now();
  }

  boolean sameAs(int otherMinutes, String otherReason, UUID by) {
    return minutes == otherMinutes && reason.equals(otherReason) && addedBy.equals(by);
  }
}
