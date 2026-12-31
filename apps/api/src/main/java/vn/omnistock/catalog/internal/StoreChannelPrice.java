package vn.omnistock.catalog.internal;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.VersionedEntity;

/** Một mặt hàng trên một kênh, chỉ ở một cửa hàng. Đứng trên {@link ChannelPrice}. */
@Entity
@DynamicUpdate // database chỉ cho sửa giá và mức bán
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StoreChannelPrice extends VersionedEntity {
  @Embeddable
  record Key(UUID storeId, UUID itemId, @Enumerated(EnumType.STRING) SalesChannel channel) {}

  /**
   * @param price giá riêng của cửa hàng này, trống là không đặt
   * @param sharedPrice giá của kênh dùng chung mọi cửa hàng, trống là không đặt
   */
  record StoreChannelPriceView(
      UUID itemId, SalesChannel channel, @Nullable Long price, @Nullable Long sharedPrice) {}

  @EmbeddedId private Key id;

  /** null = theo giá kênh chung. */
  private @Nullable Long price;

  /** null = theo mức chung. */
  private @Nullable Boolean listed;

  StoreChannelPrice(Key id) {
    this.id = id;
  }

  void change(@Nullable Long newPrice) {
    price = newPrice;
  }

  void list(@Nullable Boolean sold) {
    listed = sold;
  }
}
