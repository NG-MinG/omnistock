package vn.omnistock.catalog.internal;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Phần riêng của một mặt hàng tại một cửa hàng. Chưa có dòng nghĩa là theo giá chung và còn hàng.
 */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StoreItem extends VersionedEntity {
  @Embeddable
  record Key(UUID storeId, UUID itemId) {}

  @EmbeddedId private Key id;

  /** null = theo giá chung. */
  private @Nullable Long price;

  private boolean soldOut;

  StoreItem(Key id) {
    this.id = id;
  }

  UUID itemId() {
    return id.itemId();
  }

  void changePrice(@Nullable Long newPrice) {
    price = newPrice;
  }

  void markSoldOut(boolean value) {
    soldOut = value;
  }
}
