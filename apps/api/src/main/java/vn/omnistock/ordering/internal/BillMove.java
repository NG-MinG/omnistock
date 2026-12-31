package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần chuyển món giữa hai bill. {@code content} để biết gửi lại hay gửi nội dung khác. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BillMove extends TenantEntity {
  @Id private UUID id;
  private UUID fromOrder;
  private UUID toOrder;
  private String content;
  private UUID createdBy;
  private Instant createdAt;

  BillMove(UUID id, UUID fromOrder, UUID toOrder, String content, UUID createdBy) {
    this.id = id;
    this.fromOrder = fromOrder;
    this.toOrder = toOrder;
    this.content = content;
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  boolean sameAs(UUID otherFrom, String otherContent) {
    return fromOrder.equals(otherFrom) && content.equals(otherContent);
  }
}
