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
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.VersionedEntity;

/** Một mặt hàng trên sàn ghép với một hàng của cửa hàng, chung mọi cửa hàng (docs/specs/CHN-7). */
@Entity
@DynamicUpdate // database chỉ cho sửa tên hiện, hàng và số lượng
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelItem extends VersionedEntity {
  @Embeddable
  record Key(@Enumerated(EnumType.STRING) SalesChannel channel, String code) {}

  @EmbeddedId private Key id;
  private String label;
  private UUID itemId;

  /** Một phần trên sàn là bao nhiêu phần của {@code itemId}. */
  private int quantity;

  ChannelItem(Key id, String label, UUID itemId, int quantity) {
    this.id = id;
    match(label, itemId, quantity);
  }

  final void match(String newLabel, UUID newItem, int newQuantity) {
    label = newLabel;
    itemId = newItem;
    quantity = newQuantity;
  }

  boolean isFor(UUID otherItem, int otherQuantity) {
    return itemId.equals(otherItem) && quantity == otherQuantity;
  }
}
