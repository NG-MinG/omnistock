package vn.omnistock.customer.internal;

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

/** Một dòng sổ nợ, chỉ ghi thêm. Dương là nợ thêm, âm là bớt nợ. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CustomerEntry extends TenantEntity {
  enum EntryKind {
    CHARGE,
    PAID,
    RETURNED,
    ADJUSTED
  }

  record Reason(EntryKind kind, UUID sourceId, @Nullable UUID orderId, @Nullable String note) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID customerId;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private EntryKind kind;

  private long amount;
  private UUID sourceId;
  private @Nullable UUID orderId;
  private @Nullable String note;
  private UUID actorId;
  private Instant at;
  private LocalDate businessDate;

  CustomerEntry(UUID customerId, UUID storeId, Reason reason, long amount, UUID actorId) {
    this.customerId = customerId;
    this.storeId = storeId;
    kind = reason.kind();
    sourceId = reason.sourceId();
    orderId = reason.orderId();
    note = reason.note();
    this.amount = amount;
    this.actorId = actorId;
    at = Instant.now();
    businessDate = BusinessDay.of(at);
  }

  boolean sameAs(UUID customer, UUID store, Reason reason, long wanted) {
    return customerId.equals(customer)
        && storeId.equals(store)
        && kind == reason.kind()
        && Objects.equals(note, reason.note())
        && amount == wanted;
  }
}
