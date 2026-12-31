package vn.omnistock.promotion.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Luật tích điểm, một dòng mỗi cửa hàng. Đổi luật không đụng tới điểm đã tích. Mức riêng và đợt
 * nhân nằm ở {@link LoyaltyRate}, {@link LoyaltyBoost} theo {@code revision}.
 */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class LoyaltyProgram extends VersionedEntity {
  @Id private UUID id;
  private boolean enabled;
  private int months;

  /** Luôn tăng khi đổi, nên hai người cùng sửa thì người sau bị từ chối. */
  private int revision;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<Tier> tiers;

  private long minBill;
  private @Nullable Long maxPoints;
  private long minUse;
  private int maxUsePercent;

  @SuppressWarnings("NullAway.Init") // change điền nốt trước khi save
  LoyaltyProgram(UUID tenantId) {
    id = tenantId;
  }

  void change(LoyaltyRules rules) {
    revision++;
    enabled = rules.enabled();
    months = rules.months();
    tiers = rules.tiers();
    minBill = rules.limits().minBill();
    maxPoints = rules.limits().maxPoints();
    minUse = rules.limits().minUse();
    maxUsePercent = rules.limits().maxUsePercent();
  }

  PointLimits limits() {
    return new PointLimits(minBill, maxPoints, minUse, maxUsePercent);
  }
}
