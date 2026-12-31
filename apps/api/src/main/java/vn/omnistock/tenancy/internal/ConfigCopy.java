package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần chép cấu hình đã xong. Chỉ thêm (docs/specs/TEN-17). */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ConfigCopy extends TenantEntity {
  /** Nơi nhận và phần đã bỏ trùng, xếp theo thứ tự khóa. */
  record Order(UUID fromStoreId, List<UUID> storeIds, List<ConfigKey> parts) {
    Order {
      storeIds = storeIds.stream().distinct().sorted().toList();
      parts = parts.stream().distinct().sorted().toList();
    }
  }

  @Id private UUID id;
  private UUID fromStoreId;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<UUID> storeIds;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> parts;

  private UUID actorId;
  private Instant copiedAt;

  ConfigCopy(UUID id, Order order, UUID actorId) {
    this.id = id;
    fromStoreId = order.fromStoreId();
    storeIds = order.storeIds();
    parts = order.parts().stream().map(ConfigKey::name).toList();
    this.actorId = actorId;
    copiedAt = Instant.now();
  }

  boolean is(Order order) {
    return new Order(fromStoreId, storeIds, parts.stream().map(ConfigKey::valueOf).toList())
        .equals(order);
  }
}
