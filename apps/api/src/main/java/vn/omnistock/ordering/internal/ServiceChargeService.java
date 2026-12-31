package vn.omnistock.ordering.internal;

import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Quy tắc: docs/specs/DIN-5. */
@Service
@RequiredArgsConstructor
class ServiceChargeService {
  record Percent(int percent) {}

  private final ServiceChargeRepository charges;
  private final StoreDirectory stores;
  private final ConfigHistory history;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public int percent(CurrentUser user, UUID storeId) {
    user.require(OrderService.ORDER_TAKERS);
    stores.requireAccess(user, storeId);
    return charges.percent(storeId);
  }

  @Transactional
  public int change(CurrentUser user, UUID storeId, int percent) {
    user.require(Role.OWNER);
    stores.requireAccess(user, storeId);
    history.lock(ConfigKey.SERVICE_CHARGE, storeId);
    int from = charges.percent(storeId);
    if (from != percent) {
      var charge = charges.findById(storeId).orElseGet(() -> new ServiceCharge(storeId));
      charge.change(percent);
      charges.save(charge);
      history.record(
          user, ConfigKey.SERVICE_CHARGE, storeId, new Percent(from), new Percent(percent));
      audit.record(
          user.userId(),
          "SERVICE_CHARGE_CHANGED",
          Map.of("storeId", storeId, "from", from, "to", percent));
    }
    return percent;
  }
}
