package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Đại lý ghi đã hẹn gì với cửa hàng. Chỉ thêm; {@code tenant_id} là đại lý (docs/specs/PAR-4). */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PartnerNote extends TenantEntity {
  @Id private UUID id;
  private UUID shopId;
  private String body;
  private @Nullable LocalDate followUpOn;
  private UUID writtenBy;
  private Instant writtenAt;

  PartnerNote(UUID id, UUID shopId, String body, @Nullable LocalDate followUpOn, UUID writtenBy) {
    this.id = id;
    this.shopId = shopId;
    this.body = body;
    this.followUpOn = followUpOn;
    this.writtenBy = writtenBy;
    writtenAt = Instant.now();
  }
}
