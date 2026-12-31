package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import vn.omnistock.tenancy.VersionedEntity;

/** Mức phí dịch vụ của một cửa hàng, áp cho bàn mở từ lúc đổi. Không có dòng nghĩa là không thu. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@DynamicUpdate
class ServiceCharge extends VersionedEntity {
  /** Chặn gõ nhầm 50 thay vì 5. */
  static final int MAX_PERCENT = 30;

  @Id private UUID storeId;
  private int percent;

  ServiceCharge(UUID storeId) {
    this.storeId = storeId;
  }

  void change(int newPercent) {
    percent = newPercent;
  }

  /** Làm tròn nửa lên về đồng. */
  static long fee(int percent, long net) {
    return (Math.multiplyExact(net, (long) percent) + 50) / 100;
  }
}
