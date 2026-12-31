package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lượt dùng voucher; {@code id} cũng là ID khoản giảm của bill. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class VoucherUse extends VersionedEntity {
  @Id private UUID id;
  private UUID voucherId;
  private UUID storeId;
  private UUID orderId;
  private @Nullable UUID customerId;
  private UUID usedBy;
  private Instant usedAt;

  /** Số đã giảm thật, chốt lúc đóng bill. */
  private @Nullable Long value;

  private boolean released;

  VoucherUse(
      UUID id, UUID voucherId, UUID storeId, UUID orderId, @Nullable UUID customerId, UUID usedBy) {
    this.id = id;
    this.voucherId = voucherId;
    this.storeId = storeId;
    this.orderId = orderId;
    this.customerId = customerId;
    this.usedBy = usedBy;
    usedAt = Instant.now();
  }

  void release() {
    released = true;
  }

  void settle(long discounted) {
    if (discounted == 0) {
      release();
    } else {
      value = discounted;
    }
  }
}
