package vn.omnistock.payment.internal;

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

/** Đơn vị giao hàng ngoài, dùng chung mọi cửa hàng; tiền họ giữ thì tính riêng từng cửa hàng. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Courier extends VersionedEntity {
  /** {@code phone} trống với người chỉ cần tên để chọn. */
  record CourierView(
      UUID id, String name, @Nullable String phone, boolean active, @Nullable Integer version) {}

  @Id private UUID id;
  private String name;
  private @Nullable String phone;
  private boolean active;
  private Instant updatedAt;

  Courier(CourierView wanted) {
    id = wanted.id();
    apply(wanted);
  }

  final void apply(CourierView wanted) {
    name = wanted.name();
    phone = wanted.phone();
    active = wanted.active();
    updatedAt = Instant.now();
  }

  CourierView view() {
    return new CourierView(id, name, phone, active, version());
  }
}
