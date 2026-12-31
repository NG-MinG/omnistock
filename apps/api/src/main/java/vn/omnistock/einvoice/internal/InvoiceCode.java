package vn.omnistock.einvoice.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.TenantEntity;

/** Mã QR trên phiếu của một bill. In lại thì vẫn mã này. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class InvoiceCode extends TenantEntity {
  @Id private UUID orderId;
  private UUID storeId;
  private String secret;
  private Instant createdAt;

  InvoiceCode(UUID orderId, UUID storeId) {
    this.orderId = orderId;
    this.storeId = storeId;
    secret = PublicCode.newSecret();
    createdAt = Instant.now();
  }
}
