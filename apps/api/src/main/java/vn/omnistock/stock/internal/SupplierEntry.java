package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.TenantEntity;

/** Một dòng sổ công nợ, chỉ ghi thêm. Dương là nợ thêm, âm là bớt nợ. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SupplierEntry extends TenantEntity {
  enum DebtKind {
    BILL,
    RETURN,
    PAYMENT,
    ADJUSTMENT
  }

  enum PaidBy {
    /** Từ két của ca, đã có người duyệt. */
    DRAWER,
    /** Tiền mặt ngoài két, theo lời người ghi. */
    CASH,
    /** Chuyển khoản, theo lời người ghi; chưa đối chiếu ngân hàng. */
    TRANSFER
  }

  record Reason(DebtKind kind, @Nullable PaidBy method, UUID sourceId, @Nullable String note) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID storeId;
  private UUID supplierId;

  @Enumerated(EnumType.STRING)
  private DebtKind kind;

  private long amount;

  @Enumerated(EnumType.STRING)
  private @Nullable PaidBy method;

  private UUID sourceId;
  private @Nullable String note;
  private UUID actorId;
  private Instant at;
  private LocalDate businessDate;

  SupplierEntry(UUID storeId, UUID supplierId, Reason reason, long amount, UUID actorId) {
    this.storeId = storeId;
    this.supplierId = supplierId;
    kind = reason.kind();
    method = reason.method();
    sourceId = reason.sourceId();
    note = reason.note();
    this.amount = amount;
    this.actorId = actorId;
    at = Instant.now();
    businessDate = BusinessDay.of(at);
  }

  boolean sameAs(UUID store, UUID supplier, Reason reason, long wanted) {
    return storeId.equals(store)
        && supplierId.equals(supplier)
        && kind == reason.kind()
        && method == reason.method()
        && Objects.equals(note, reason.note())
        && amount == wanted;
  }
}
