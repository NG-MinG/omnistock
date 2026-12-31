package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Vật tư hoặc hàng để trong kho. Đơn vị cố định vì mọi số trong sổ tính theo nó. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockItem extends VersionedEntity {
  /** {@code lowAt} 0 là không nhắc sắp hết. */
  record StockItemView(
      UUID id,
      String name,
      String unit,
      long lowAt,
      boolean active,
      @Nullable UUID photoId,
      boolean tracksExpiry,
      @Nullable Integer version) {
    StockItemView tracking(boolean expiry) {
      return new StockItemView(id, name, unit, lowAt, active, photoId, expiry, version);
    }
  }

  @Id private UUID id;
  private String name;
  private String unit;
  private long lowAt;
  private boolean active;
  private @Nullable UUID photoId;
  private boolean tracksExpiry;
  private Instant updatedAt;

  StockItem(StockItemView wanted) {
    id = wanted.id();
    unit = wanted.unit();
    apply(wanted);
  }

  final void apply(StockItemView wanted) {
    name = wanted.name();
    lowAt = wanted.lowAt();
    active = wanted.active();
    photoId = wanted.photoId();
    tracksExpiry = wanted.tracksExpiry();
    updatedAt = Instant.now();
  }

  /** Hàng hóa trên danh sách hàng đổi tên, đổi ảnh thì mục kho của nó đổi theo. */
  void follow(String newName, @Nullable UUID newPhotoId) {
    if (!name.equals(newName) || !Objects.equals(photoId, newPhotoId)) {
      name = newName;
      photoId = newPhotoId;
      updatedAt = Instant.now();
    }
  }

  StockItemView view() {
    return new StockItemView(id, name, unit, lowAt, active, photoId, tracksExpiry, version());
  }
}
