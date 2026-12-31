package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/**
 * Một lần thêm hàng vào đơn. ID do client sinh; {@code content} để biết gửi lại hay gửi nội dung
 * khác.
 */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OrderRound extends TenantEntity {
  @Id private UUID id;
  private UUID orderId;
  private String content;

  /** Null: khách tự gọi. */
  private @Nullable UUID createdBy;

  private Instant createdAt;

  OrderRound(UUID id, UUID orderId, String content, @Nullable UUID createdBy) {
    this.id = id;
    this.orderId = orderId;
    this.content = content;
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }
}
