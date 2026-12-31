package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.promotion.internal.LoyaltyRules.Rate;
import vn.omnistock.tenancy.TenantEntity;

/** Mức riêng của một mặt hàng hoặc nhóm trong một {@code revision} của luật. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class LoyaltyRate extends TenantEntity {
  @Id private UUID id;
  private int revision;
  private @Nullable UUID itemId;
  private @Nullable UUID categoryId;
  private int permille;

  LoyaltyRate(int revision, Rate rate) {
    id = UUID.randomUUID();
    this.revision = revision;
    itemId = rate.itemId();
    categoryId = rate.categoryId();
    permille = rate.permille();
  }

  Rate rate() {
    return new Rate(itemId, categoryId, permille);
  }
}
