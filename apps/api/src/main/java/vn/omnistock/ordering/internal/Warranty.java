package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Serial của một máy đã bán (docs/specs/INV-11). Ghi nhầm thì đánh dấu bỏ, không xóa, không sửa.
 */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Getter(AccessLevel.PACKAGE)
class Warranty extends VersionedEntity {
  /** Người vừa ghi tự sửa được trong khoảng này; sau đó cần quản lý. */
  private static final Duration SLIP = Duration.ofMinutes(15);

  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private UUID itemId;
  private String serial;

  /** Ngày cuối còn bảo hành. Trống: không bảo hành. */
  private @Nullable LocalDate validUntil;

  private UUID recordedBy;
  private Instant recordedAt;

  /** Phiếu trả đang chờ duyệt có máy này, hoặc phiếu đã thả số này ra. */
  private @Nullable UUID returnId;

  private @Nullable UUID voidedBy;
  private @Nullable Instant voidedAt;

  Warranty(UUID id, SalesOrder order, UUID itemId, String serial, int months, UUID recordedBy) {
    this.id = id;
    storeId = order.storeId();
    orderId = order.id();
    this.itemId = itemId;
    this.serial = serial;
    validUntil = months == 0 ? null : order.businessDate().plusMonths(months);
    this.recordedBy = recordedBy;
    recordedAt = Instant.now();
  }

  /** Máy quét và tem in hay chen khoảng trắng, chữ thường. */
  static String normalized(String typed) {
    return typed.replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
  }

  boolean justRecordedBy(UUID person) {
    return recordedBy.equals(person) && Instant.now().isBefore(recordedAt.plus(SLIP));
  }

  boolean voided() {
    return voidedAt != null;
  }

  void hold(@Nullable UUID returning) {
    returnId = returning;
  }

  /** Bill được dồn hoặc tách; hạn bảo hành giữ nguyên. */
  void moveTo(SalesOrder order) {
    orderId = order.id();
  }

  void cancel(UUID person) {
    voidedBy = person;
    voidedAt = Instant.now();
  }
}
