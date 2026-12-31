package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lần chủ cửa hàng cho đại lý của mình vào xem (docs/specs/PAR-2). Hạn không đổi được. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SupportGrant extends VersionedEntity {
  @Id
  @Column(updatable = false)
  private UUID id;

  @Column(updatable = false)
  private UUID partnerId;

  @Column(updatable = false)
  private UUID grantedBy;

  @Column(updatable = false)
  private Instant grantedAt;

  @Column(updatable = false)
  private Instant expiresAt;

  private @Nullable Instant endedAt;
  private @Nullable UUID endedBy;

  SupportGrant(UUID id, UUID partnerId, UUID grantedBy, Instant now, Duration lasting) {
    this.id = id;
    this.partnerId = partnerId;
    this.grantedBy = grantedBy;
    this.grantedAt = now;
    this.expiresAt = now.plus(lasting);
  }

  boolean openAt(Instant now) {
    return endedAt == null && expiresAt.isAfter(now);
  }

  void end(UUID person, Instant now) {
    endedAt = now;
    endedBy = person;
  }
}
