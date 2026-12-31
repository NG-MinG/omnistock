package vn.omnistock.stock.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Đơn đặt hàng: chưa đổi tồn, chưa sinh nợ. Nhận một lần là đóng. */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PurchaseOrder extends VersionedEntity {
  enum PurchaseStatus {
    OPEN,
    RECEIVED,
    CANCELLED
  }

  /** {@code amount}: thành tiền dự kiến, trống khi chưa hỏi giá. */
  @Embeddable
  record OrderedLine(UUID stockItemId, long quantity, @Nullable Long amount) {}

  record Content(UUID supplierId, @Nullable String note, List<OrderedLine> lines) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private UUID storeId;

  @Getter(AccessLevel.PACKAGE)
  private UUID supplierId;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private PurchaseStatus status;

  @Getter(AccessLevel.PACKAGE)
  private UUID createdBy;

  @Getter(AccessLevel.PACKAGE)
  private Instant createdAt;

  @ElementCollection
  @CollectionTable(name = "purchase_order_line", joinColumns = @JoinColumn(name = "order_id"))
  @OrderColumn(name = "position")
  private List<OrderedLine> lines = new ArrayList<>();

  PurchaseOrder(UUID id, UUID storeId, Content content, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    supplierId = content.supplierId();
    note = content.note();
    status = PurchaseStatus.OPEN;
    this.createdBy = createdBy;
    createdAt = Instant.now();
    lines.addAll(content.lines());
  }

  boolean sameAs(UUID store, Content content) {
    return storeId.equals(store)
        && supplierId.equals(content.supplierId())
        && Objects.equals(note, content.note())
        && lines().equals(content.lines());
  }

  void close(PurchaseStatus as) {
    status = as;
  }

  List<OrderedLine> lines() {
    return List.copyOf(lines);
  }
}
