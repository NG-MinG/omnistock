package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import vn.omnistock.tenancy.VersionedEntity;

/** Mức làm tròn tiền mặt của một cửa hàng. Không có dòng nghĩa là thu đúng số lẻ. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@DynamicUpdate
class CashRounding extends VersionedEntity {
  /** Số bớt luôn nhỏ hơn mức cao nhất. */
  static final int MAX_UNIT = 1_000;

  @Id private UUID storeId;
  private int unit;

  CashRounding(UUID storeId) {
    this.storeId = storeId;
  }

  void change(int newUnit) {
    unit = newUnit;
  }

  /** Phần lẻ bớt cho khách. Luôn làm tròn xuống; nợ nhỏ hơn mức thì thu đúng số. */
  static long off(int unit, long due) {
    return unit == 0 || due < unit ? 0 : due % unit;
  }
}
