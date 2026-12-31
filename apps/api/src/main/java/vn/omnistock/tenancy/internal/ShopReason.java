package vn.omnistock.tenancy.internal;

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
import vn.omnistock.tenancy.VersionedEntity;

/** Lý do cửa hàng tự thêm cho một việc, cạnh các lý do có sẵn. Quy tắc: docs/specs/TEN-10. */
@Entity
@DynamicUpdate // database chỉ cho sửa danh sách
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ShopReason extends VersionedEntity {
  enum Use {
    CANCEL,
    DISCOUNT,
    RETURN,
    STOCK_ISSUE,
    SPENDING
  }

  @Id private UUID id;

  @Getter(AccessLevel.PACKAGE)
  @Enumerated(EnumType.STRING)
  private Use usedFor;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> labels = List.of();

  ShopReason(Use usedFor) {
    id = UUID.randomUUID();
    this.usedFor = usedFor;
  }

  List<String> labels() {
    return List.copyOf(labels);
  }

  void change(List<String> next) {
    labels = List.copyOf(next);
  }
}
