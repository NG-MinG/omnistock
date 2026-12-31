package vn.omnistock.printing.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.tenancy.VersionedEntity;

/** Khổ giấy, các dòng đã tắt và bố cục của một loại phiếu ở một cửa hàng. */
@Entity
@DynamicUpdate // database chỉ cho sửa khổ giấy, các dòng tắt và bố cục
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PrintTemplate extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;

  @Getter(AccessLevel.PACKAGE)
  @Enumerated(EnumType.STRING)
  private PrintKind kind;

  @Getter(AccessLevel.PACKAGE)
  @Enumerated(EnumType.STRING)
  private Paper paper;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> hidden = List.of();

  /** Trống: bố cục có sẵn, trừ các dòng đã tắt. */
  @JdbcTypeCode(SqlTypes.JSON)
  private @Nullable List<LayoutBlock> layout;

  PrintTemplate(UUID storeId, PrintKind kind) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.kind = kind;
    paper = Paper.usualFor(kind);
  }

  List<PrintPart> hidden() {
    return hidden.stream().map(PrintPart::valueOf).toList();
  }

  List<LayoutBlock> layout() {
    return layout == null ? PrintLayout.without(kind, hidden()) : List.copyOf(layout);
  }

  void change(Paper nextPaper, List<PrintPart> nextHidden, List<LayoutBlock> nextLayout) {
    paper = nextPaper;
    hidden = nextHidden.stream().map(PrintPart::name).toList();
    layout = nextLayout.equals(PrintLayout.without(kind, nextHidden)) ? null : nextLayout;
  }
}
