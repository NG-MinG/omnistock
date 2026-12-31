package vn.omnistock.catalog.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.TenantEntity;

/**
 * Lịch sử giá, chỉ ghi thêm. {@code storeId} và {@code channel} cùng null là giá chung; {@code
 * price} null là bỏ giá riêng.
 */
@Entity
@Immutable
@Table(name = "menu_price_change")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PriceChange extends TenantEntity {
  record Entry(
      @Nullable UUID storeId,
      @Nullable SalesChannel channel,
      @Nullable Long price,
      UUID changedBy,
      Instant changedAt) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID itemId;
  private @Nullable UUID storeId;

  @Enumerated(EnumType.STRING)
  private @Nullable SalesChannel channel;

  private @Nullable Long price;
  private UUID changedBy;
  private Instant changedAt;

  PriceChange(UUID itemId, @Nullable UUID storeId, @Nullable Long price, UUID changedBy) {
    this.itemId = itemId;
    this.storeId = storeId;
    this.price = price;
    this.changedBy = changedBy;
    this.changedAt = Instant.now();
  }

  static PriceChange onChannel(
      UUID itemId,
      @Nullable UUID storeId,
      SalesChannel channel,
      @Nullable Long price,
      UUID changedBy) {
    var change = new PriceChange(itemId, storeId, price, changedBy);
    change.channel = channel;
    return change;
  }

  Entry view() {
    return new Entry(storeId, channel, price, changedBy, changedAt);
  }
}
