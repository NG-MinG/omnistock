package vn.omnistock.media.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.TenantEntity;

/** Có dòng này nghĩa là cả hai cỡ đã nằm trong kho tệp. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Photo extends TenantEntity {
  @Id private UUID id;
  private UUID createdBy;
  private Instant createdAt;

  /** Nằm ở {@link PhotoShelf#RESTRICTED}. */
  private boolean restricted;
}
