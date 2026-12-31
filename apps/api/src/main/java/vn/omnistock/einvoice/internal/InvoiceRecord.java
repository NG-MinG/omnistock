package vn.omnistock.einvoice.internal;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần ghi số hóa đơn. Ghi sai thì thêm dòng mới, nói sửa dòng nào và vì sao. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class InvoiceRecord extends TenantEntity {
  /**
   * @param record dòng đang có hiệu lực mà lần này sửa
   */
  record Correction(UUID record, String reason) {}

  @Id private UUID id;
  private UUID requestId;
  @Embedded private IssuedInvoice invoice;
  private @Nullable UUID corrects;
  private @Nullable String reason;
  private UUID recordedBy;
  private Instant recordedAt;

  InvoiceRecord(
      UUID id,
      UUID requestId,
      IssuedInvoice invoice,
      @Nullable Correction correction,
      UUID recordedBy) {
    this.id = id;
    this.requestId = requestId;
    this.invoice = invoice;
    if (correction != null) {
      corrects = correction.record();
      reason = correction.reason();
    }
    this.recordedBy = recordedBy;
    recordedAt = Instant.now();
  }

  boolean sameAs(UUID request, IssuedInvoice wanted, @Nullable Correction correction) {
    return requestId.equals(request)
        && invoice.equals(wanted)
        && Objects.equals(corrects, correction == null ? null : correction.record())
        && Objects.equals(reason, correction == null ? null : correction.reason());
  }
}
