package vn.omnistock.tenancy.internal;

import java.util.HashMap;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Quy tắc: docs/specs/TEN-8. */
@Service
@RequiredArgsConstructor
class TradeService {
  private final TenantRepository tenants;
  private final AuditLog audit;

  @Transactional
  public void change(CurrentUser user, @Nullable BusinessLine line) {
    user.require(Role.OWNER);
    var tenant = tenants.findAndLockById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var lineBefore = tenant.line();
    if (lineBefore == line) {
      return;
    }
    tenant.changeLine(line);
    var detail = new HashMap<String, Object>(); // Map.of không nhận null
    detail.put("from", lineBefore);
    detail.put("to", line);
    audit.record(user.userId(), "TRADE_CHANGED", detail);
  }
}
