package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.VersionedEntity;

/** Mỗi vai trò tự giảm được tối đa bao nhiêu phần trăm của đơn ở một cửa hàng. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class DiscountPolicy extends VersionedEntity {
  record Limits(int cashierPercent, int managerPercent) {
    int of(Role role) {
      return switch (role) {
        case OWNER -> 100;
        case MANAGER -> managerPercent;
        case CASHIER -> cashierPercent;
        default -> 0;
      };
    }
  }

  static final Limits DEFAULT = new Limits(0, 20);

  @Id private UUID storeId;
  private int cashierPercent;
  private int managerPercent;

  DiscountPolicy(UUID storeId) {
    this.storeId = storeId;
  }

  Limits limits() {
    return new Limits(cashierPercent, managerPercent);
  }

  void change(Limits limits) {
    cashierPercent = limits.cashierPercent();
    managerPercent = limits.managerPercent();
  }
}
