package vn.omnistock.stock.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Giá của một phiếu nhập hoặc phiếu trả hàng. Ghi sai thì ghi bản sau; bản cuối có hiệu lực. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SupplierBill extends TenantEntity {
  @Embeddable
  record BilledLine(UUID stockItemId, long amount) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  private UUID storeId;

  @Getter(AccessLevel.PACKAGE)
  private UUID documentId;

  @Getter(AccessLevel.PACKAGE)
  private int revision;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID supplierId;

  @Getter(AccessLevel.PACKAGE)
  private long total;

  private UUID createdBy;
  private Instant createdAt;

  @ElementCollection
  @CollectionTable(name = "supplier_bill_line", joinColumns = @JoinColumn(name = "bill_id"))
  @OrderColumn(name = "position")
  private List<BilledLine> lines = new ArrayList<>();

  SupplierBill(
      UUID id,
      StockDocument document,
      int revision,
      @Nullable UUID supplierId,
      List<BilledLine> lines,
      UUID createdBy) {
    this.id = id;
    storeId = document.storeId();
    documentId = document.id();
    this.revision = revision;
    this.supplierId = supplierId;
    this.lines.addAll(lines);
    total = lines.stream().mapToLong(BilledLine::amount).reduce(0, Math::addExact);
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  boolean sameAs(UUID document, @Nullable UUID supplier, List<BilledLine> wanted) {
    return documentId.equals(document)
        && Objects.equals(supplierId, supplier)
        && List.copyOf(lines).equals(wanted);
  }

  Map<UUID, Long> amounts() {
    return lines.stream().collect(Collectors.toMap(BilledLine::stockItemId, BilledLine::amount));
  }
}
