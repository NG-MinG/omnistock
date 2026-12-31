package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import vn.omnistock.tenancy.VersionedEntity;

/** Phần tồn để dành cho một đơn web, hết hạn thì tự thôi giữ. */
@Entity
@DynamicUpdate // database chỉ cho sửa hạn
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockHold extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private UUID stockItemId;
  private long quantity;
  private Instant until;

  StockHold(UUID storeId, UUID orderId, UUID stockItemId, long quantity, Instant until) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.orderId = orderId;
    this.stockItemId = stockItemId;
    this.quantity = quantity;
    this.until = until;
  }

  void keepUntil(Instant time) {
    until = time;
  }
}
