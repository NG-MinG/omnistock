package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Lời hứa về giá và số lượng; mỗi chuyến giao là một đơn quầy (docs/specs/ORD-9). */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SalesQuote extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private int number;

  /** Tên công trình hoặc tên gọi; vào nhãn của mọi đơn giao. */
  private String title;

  private @Nullable UUID customerId;
  private @Nullable String note;
  private LocalDate validUntil;

  /** Băm nội dung, để nhận ra lần gửi lại. */
  private String content;

  private UUID createdBy;
  private Instant createdAt;
  private @Nullable UUID closedBy;
  private @Nullable Instant closedAt;

  SalesQuote(
      UUID id,
      UUID storeId,
      int number,
      SalesQuotes.NewQuote wanted,
      String content,
      UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    this.number = number;
    title = wanted.title();
    customerId = wanted.customerId();
    note = wanted.note();
    validUntil = wanted.validUntil();
    this.content = content;
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  boolean closed() {
    return closedAt != null;
  }

  void extend(LocalDate until) {
    validUntil = until;
  }

  void close(UUID by) {
    closedBy = by;
    closedAt = Instant.now();
  }
}
