package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.promotion.internal.PointFormula.Basis;
import vn.omnistock.promotion.internal.PointFormula.Line;
import vn.omnistock.tenancy.TenantEntity;

/** Công thức đã áp cho một mặt hàng lúc đóng bill, để trả hàng thu lại đúng mức. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PointEntryLine extends TenantEntity {
  @Id private UUID id;
  private long entryId;
  private int position;
  private UUID itemId;
  private String name;
  private long paid;
  private int permille;

  @Enumerated(EnumType.STRING)
  private Basis basis;

  private int tenths;
  private @Nullable String boostName;

  PointEntryLine(long entryId, int position, Line line) {
    id = UUID.randomUUID();
    this.entryId = entryId;
    this.position = position;
    itemId = line.itemId();
    name = line.name();
    paid = line.paid();
    permille = line.permille();
    basis = line.basis();
    tenths = line.tenths();
    boostName = line.boostName();
  }

  Line line() {
    return line(paid);
  }

  /** Cùng mức, với phần tiền khách còn giữ. */
  Line line(long kept) {
    return new Line(itemId, name, kept, permille, basis, tenths, boostName);
  }

  UUID itemId() {
    return itemId;
  }
}
