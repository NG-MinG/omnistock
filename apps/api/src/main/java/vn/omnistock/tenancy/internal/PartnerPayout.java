package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần Omnistock đã chuyển hoa hồng cho đại lý. Không sửa, không hủy. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PartnerPayout extends TenantEntity {
  @Id private UUID id;
  private long amount;
  private String reference;
  private UUID createdBy;
  private Instant createdAt;

  PartnerPayout(UUID id, long amount, String reference, UUID createdBy, Instant createdAt) {
    this.id = id;
    this.amount = amount;
    this.reference = reference;
    this.createdBy = createdBy;
    this.createdAt = createdAt;
  }
}
