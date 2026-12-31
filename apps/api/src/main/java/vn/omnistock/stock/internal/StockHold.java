package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.VersionedEntity;

/** Phần tồn để dành cho một đơn web, hết hạn thì tự thôi giữ. */
@Entity
@DynamicUpdate // database chỉ cho sửa hạn
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockHold extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private UUID stockItemId;
  private long quantity;
  private Instant until;
  private @Nullable SalesChannel channel;
  private @Nullable UUID targetItemId;
  private @Nullable Integer targetQuantity;

  StockHold(UUID storeId, UUID orderId, UUID stockItemId, long quantity, Instant until) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.orderId = orderId;
    this.stockItemId = stockItemId;
    this.quantity = quantity;
    this.until = until;
  }

  StockHold(
      UUID storeId,
      UUID reservationId,
      UUID stockItemId,
      long quantity,
      Instant until,
      SalesChannel channel,
      UUID targetItemId,
      int targetQuantity) {
    this(storeId, reservationId, stockItemId, quantity, until);
    this.channel = channel;
    this.targetItemId = targetItemId;
    this.targetQuantity = targetQuantity;
  }

  void keepUntil(Instant time) {
    until = time;
  }

  void consume(int sold) {
    if (channel == null || targetQuantity == null || targetQuantity < 1) {
      return;
    }
    int consumed = Math.min(sold, targetQuantity);
    if (consumed == targetQuantity) {
      until = Instant.now();
      return;
    }
    long perItem = quantity / targetQuantity;
    targetQuantity -= consumed;
    quantity -= Math.multiplyExact(perItem, consumed);
  }
}
