package vn.omnistock.catalog.internal;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import vn.omnistock.tenancy.VersionedEntity;

/** Tình trạng một tùy chọn tại một cửa hàng. Chưa có dòng nghĩa là có bán và còn. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StoreOption extends VersionedEntity {
  @Embeddable
  record Key(UUID storeId, UUID optionId) {}

  @EmbeddedId private Key id;
  private boolean soldOut;

  /** Cửa hàng này không bán tùy chọn đó. */
  private boolean withheld;

  StoreOption(Key id) {
    this.id = id;
  }

  UUID optionId() {
    return id.optionId();
  }

  void withhold(boolean value) {
    withheld = value;
  }

  void markSoldOut(boolean value) {
    soldOut = value;
  }
}
