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

/** Một mặt hàng trên một kênh, chung mọi cửa hàng. Chưa có dòng là có bán, theo giá cửa hàng. */
@Entity
@DynamicUpdate // database chỉ cho sửa giá và mức bán
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelPrice extends VersionedEntity {
  @Embeddable
  record Key(UUID itemId, @Enumerated(EnumType.STRING) SalesChannel channel) {}

  record View(UUID itemId, SalesChannel channel, long price) {}

  @EmbeddedId private Key id;

  /** null = theo giá cửa hàng. */
  private @Nullable Long price;

  private boolean listed = true;

  ChannelPrice(Key id) {
    this.id = id;
  }

  UUID itemId() {
    return id.itemId();
  }

  SalesChannel channel() {
    return id.channel();
  }

  void change(@Nullable Long newPrice) {
    price = newPrice;
  }

  void list(boolean sold) {
    listed = sold;
  }
}
