package vn.omnistock.printing.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần gửi in. Trình duyệt không cho biết giấy đã ra hay chưa. */
@Entity
@Immutable
@Table(name = "print_log")
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PrintEntry extends TenantEntity {
  /** Client sinh: bấm lại do đứt mạng không thành hai lần in. */
  @Id private UUID id;

  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private PrintKind kind;

  private UUID documentId;
  private @Nullable UUID orderId;
  private @Nullable String part;
  private int number;
  private UUID printedBy;
  private Instant printedAt;

  PrintEntry(
      UUID id,
      UUID storeId,
      PrintKind kind,
      UUID documentId,
      @Nullable UUID orderId,
      @Nullable String part,
      int number,
      UUID printedBy) {
    this.id = id;
    this.storeId = storeId;
    this.kind = kind;
    this.documentId = documentId;
    this.orderId = orderId;
    this.part = part;
    this.number = number;
    this.printedBy = printedBy;
    printedAt = Instant.now();
  }

  boolean sameAs(
      UUID store, PrintKind wanted, UUID document, @Nullable String wantedPart, UUID by) {
    return storeId.equals(store)
        && kind == wanted
        && documentId.equals(document)
        && Objects.equals(part, wantedPart)
        && printedBy.equals(by);
  }
}
