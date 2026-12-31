package vn.omnistock.payment.internal;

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

/** Quy tắc: docs/specs/PAY-8. */
@Service
@RequiredArgsConstructor
class CashRoundingService {
  record Unit(int unit) {}

  private final CashRoundingRepository roundings;
  private final StoreDirectory stores;
  private final ConfigHistory history;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public int unit(CurrentUser user, UUID storeId) {
    user.require(ShiftService.CASH_HANDLERS);
    stores.requireAccess(user, storeId);
    return roundings.unit(storeId);
  }

  @Transactional
  public int change(CurrentUser user, UUID storeId, int unit) {
    user.require(Role.OWNER);
    stores.requireAccess(user, storeId);
    history.lock(ConfigKey.CASH_ROUNDING, storeId);
    int from = roundings.unit(storeId);
    if (from != unit) {
      var rounding = roundings.findById(storeId).orElseGet(() -> new CashRounding(storeId));
      rounding.change(unit);
      roundings.save(rounding);
      history.record(user, ConfigKey.CASH_ROUNDING, storeId, new Unit(from), new Unit(unit));
      audit.record(
          user.userId(),
          "CASH_ROUNDING_CHANGED",
          Map.of("storeId", storeId, "from", from, "to", unit));
    }
    return unit;
  }
}
