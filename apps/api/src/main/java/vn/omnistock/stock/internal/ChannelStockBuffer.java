package vn.omnistock.stock.internal;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelStockBuffer extends VersionedEntity {
  @Embeddable
  record Key(java.util.UUID storeId, @Enumerated(EnumType.STRING) SalesChannel channel) {}

  @EmbeddedId private Key id;
  private int quantity;

  ChannelStockBuffer(Key id, int quantity) {
    this.id = id;
    this.quantity = quantity;
  }

  void change(int value) {
    quantity = value;
  }
}
