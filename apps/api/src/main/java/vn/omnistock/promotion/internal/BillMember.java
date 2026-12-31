package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Khách của một bill, và ai đã gắn. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BillMember extends VersionedEntity {
  @Id private UUID orderId;
  private @Nullable UUID customerId;
  private UUID attachedBy;
  private Instant attachedAt;

  BillMember(UUID orderId, @Nullable UUID customerId, UUID attachedBy) {
    this.orderId = orderId;
    this.customerId = customerId;
    this.attachedBy = attachedBy;
    attachedAt = Instant.now();
  }

  void change(@Nullable UUID customer, UUID by) {
    customerId = customer;
    attachedBy = by;
    attachedAt = Instant.now();
  }
}
