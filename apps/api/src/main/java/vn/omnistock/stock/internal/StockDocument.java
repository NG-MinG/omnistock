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
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.VersionedEntity;

/** Phiếu nhập, xuất hoặc kiểm kê. Lập xong chỉ còn đổi được trạng thái duyệt. */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockDocument extends VersionedEntity {
  enum Kind {
    RECEIPT,
    ISSUE,
    COUNT
  }

  /** {@code quantity}: số nhập, số xuất, hoặc số đếm được. */
  record Counted(
      UUID stockItemId, long quantity, @Nullable LocalDate expiresOn, @Nullable String lot) {
    Counted(UUID stockItemId, long quantity) {
      this(stockItemId, quantity, null, null);
    }

    Optional<LocalDate> expiry() {
      return Optional.ofNullable(expiresOn);
    }
  }

  record Content(
      Kind kind,
      @Nullable IssueReason reason,
      @Nullable String note,
      @Nullable UUID photoId,
      @Nullable UUID supplierId,
      @Nullable UUID purchaseOrderId,
      List<Counted> lines) {}

  /** {@code book}: số sổ lúc gửi phiếu kiểm kê. */
  @Embeddable
  record Line(
      UUID stockItemId,
      long quantity,
      @Nullable Long book,
      @Nullable LocalDate expiresOn,
      @Nullable String lot) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private Kind kind;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private @Nullable IssueReason reason;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable String note;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID photoId;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID supplierId;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID purchaseOrderId;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private ApprovalStatus status;

  @Getter(AccessLevel.PACKAGE)
  private UUID createdBy;

  @Getter(AccessLevel.PACKAGE)
  private Instant createdAt;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID decidedBy;

  private @Nullable Instant decidedAt;

  @ElementCollection
  @CollectionTable(name = "stock_document_line", joinColumns = @JoinColumn(name = "document_id"))
  @OrderColumn(name = "position")
  private List<Line> lines = new ArrayList<>();

  /**
   * @param book tồn lúc này, đang bị khóa; chỉ dùng cho kiểm kê
   */
  StockDocument(UUID id, UUID storeId, Content content, Map<UUID, Long> book, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    kind = content.kind();
    reason = content.reason();
    note = content.note();
    photoId = content.photoId();
    supplierId = content.supplierId();
    purchaseOrderId = content.purchaseOrderId();
    status = ApprovalStatus.PENDING;
    this.createdBy = createdBy;
    // Database giữ tới micro giây; cắt ở đây để so được với giờ của dòng sổ.
    createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
    content
        .lines()
        .forEach(l ->
            lines.add(
                new Line(
                    l.stockItemId(),
                    l.quantity(),
                    book.get(l.stockItemId()),
                    l.expiresOn(),
                    l.lot())));
  }

  boolean sameAs(UUID store, UUID person, Content content) {
    return storeId.equals(store)
        && createdBy.equals(person)
        && kind == content.kind()
        && reason == content.reason()
        && Objects.equals(note, content.note())
        && Objects.equals(photoId, content.photoId())
        && Objects.equals(supplierId, content.supplierId())
        && Objects.equals(purchaseOrderId, content.purchaseOrderId())
        && lines.stream()
            .map(l -> new Counted(l.stockItemId(), l.quantity(), l.expiresOn(), l.lot()))
            .toList()
            .equals(content.lines());
  }

  void decide(ApprovalStatus decision, UUID by) {
    status = decision;
    decidedBy = by;
    decidedAt = Instant.now();
  }

  List<Line> lines() {
    return List.copyOf(lines);
  }

  List<UUID> stockItemIds() {
    return lines.stream().map(Line::stockItemId).distinct().toList();
  }

  /** Mỗi hàng một dòng: tồn, tiền, đơn đặt tính theo hàng, không theo lô. */
  List<Line> totals() {
    var byItem = new LinkedHashMap<UUID, Line>();
    for (var line : lines) {
      byItem.merge(
          line.stockItemId(),
          new Line(line.stockItemId(), line.quantity(), line.book(), null, null),
          (a, b) ->
              new Line(
                  a.stockItemId(),
                  Math.addExact(a.quantity(), b.quantity()),
                  a.book(),
                  null,
                  null));
    }
    return List.copyOf(byItem.values());
  }

  boolean returned() {
    return reason == IssueReason.RETURNED;
  }

  /** Hàng mua vào hoặc trả lại, và đã thật sự vào ra kho: ghi giá được. */
  boolean billable() {
    return (kind == Kind.RECEIPT || returned()) && status == ApprovalStatus.APPROVED;
  }

  StockEntry.Kind entryKind() {
    return switch (kind) {
      case RECEIPT -> StockEntry.Kind.RECEIVED;
      case ISSUE -> Objects.requireNonNull(reason).entryKind();
      case COUNT -> StockEntry.Kind.COUNTED;
    };
  }

  /** Phần cộng vào tồn khi phiếu có hiệu lực. */
  Map<UUID, Long> changes() {
    var changes = new HashMap<UUID, Long>();
    for (var line : totals()) {
      long change =
          switch (kind) {
            case RECEIPT -> line.quantity();
            case ISSUE -> -line.quantity();
            case COUNT -> line.quantity() - Objects.requireNonNull(line.book());
          };
      if (change != 0) {
        changes.put(line.stockItemId(), change);
      }
    }
    return changes;
  }
}
