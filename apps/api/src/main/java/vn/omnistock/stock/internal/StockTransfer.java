package vn.omnistock.stock.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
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
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.stock.internal.StockDocument.Counted;
import vn.omnistock.tenancy.VersionedEntity;

/** Hàng đi từ cửa hàng này sang cửa hàng khác. Quy tắc: docs/specs/INV-7. */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockTransfer extends VersionedEntity {
  enum TransferStatus {
    SENT,
    RECEIVED,
    CANCELLED
  }

  record Content(UUID toStoreId, @Nullable String note, List<Counted> lines) {}

  /** {@code unitCost}: giá vốn ở kho gửi lúc gửi, phần nghìn đồng; trống là chưa biết. */
  @Embeddable
  record Line(UUID stockItemId, long sent, @Nullable Long unitCost) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private UUID fromStoreId;

  @Getter(AccessLevel.PACKAGE)
  private UUID toStoreId;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private TransferStatus status;

  @Getter(AccessLevel.PACKAGE)
  private UUID sentBy;

  @Getter(AccessLevel.PACKAGE)
  private Instant sentAt;

  /** Người nhận hoặc người hủy. */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID closedBy;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable Instant closedAt;

  @ElementCollection
  @CollectionTable(name = "stock_transfer_line", joinColumns = @JoinColumn(name = "transfer_id"))
  @OrderColumn(name = "position")
  private List<Line> lines = new ArrayList<>();

  /** Số thực nhận, cùng thứ tự với {@link #lines}; rỗng khi chưa nhận. */
  @ElementCollection
  @CollectionTable(name = "stock_transfer_receipt", joinColumns = @JoinColumn(name = "transfer_id"))
  @OrderColumn(name = "position")
  @Column(name = "received")
  private List<Long> received = new ArrayList<>();

  StockTransfer(
      UUID id, UUID fromStoreId, Content content, Map<UUID, Long> unitCosts, UUID sentBy) {
    this.id = id;
    this.fromStoreId = fromStoreId;
    toStoreId = content.toStoreId();
    note = content.note();
    status = TransferStatus.SENT;
    this.sentBy = sentBy;
    sentAt = Instant.now();
    content
        .lines()
        .forEach(l ->
            lines.add(new Line(l.stockItemId(), l.quantity(), unitCosts.get(l.stockItemId()))));
  }

  boolean sameAs(UUID store, UUID person, Content content) {
    return fromStoreId.equals(store)
        && sentBy.equals(person)
        && toStoreId.equals(content.toStoreId())
        && Objects.equals(note, content.note())
        && lines.stream()
            .map(l -> new Counted(l.stockItemId(), l.sent()))
            .toList()
            .equals(content.lines());
  }

  /** {@code counted} phải có đủ đúng các thứ đã gửi. */
  void receive(Map<UUID, Long> counted, UUID by) {
    lines.forEach(l -> received.add(Objects.requireNonNull(counted.get(l.stockItemId()))));
    close(TransferStatus.RECEIVED, by);
  }

  void cancel(UUID by) {
    close(TransferStatus.CANCELLED, by);
  }

  private void close(TransferStatus end, UUID by) {
    status = end;
    closedBy = by;
    closedAt = Instant.now();
  }

  List<Line> lines() {
    return List.copyOf(lines);
  }

  List<UUID> stockItemIds() {
    return lines.stream().map(Line::stockItemId).toList();
  }

  List<Long> received() {
    return List.copyOf(received);
  }
}
