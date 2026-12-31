package vn.omnistock.stock.internal;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Tồn hiện tại, chỉ để đọc; thay đổi đi qua {@link StockLevelRepository#add}. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockLevel extends TenantEntity {
  @Embeddable
  record Key(UUID storeId, UUID stockItemId) {}

  @EmbeddedId private Key id;
  private long onHand;

  /** Bình quân, phần nghìn đồng một đơn vị; trống là chưa ghi giá lần nào. */
  private @Nullable Long unitCost;
}
