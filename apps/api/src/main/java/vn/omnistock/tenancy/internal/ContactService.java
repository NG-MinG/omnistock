package vn.omnistock.tenancy.internal;

import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Quy tắc: docs/specs/TEN-13. */
@Service
@RequiredArgsConstructor
class ContactService {
  private final TenantRepository tenants;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public TenantContact find(CurrentUser user) {
    user.require(Role.OWNER);
    return tenants.findById(user.tenantId()).orElseThrow(BusinessException::notFound).contact();
  }

  @Transactional
  public TenantContact change(CurrentUser user, TenantContact typed) {
    user.require(Role.OWNER);
    var tenant = tenants.findAndLockById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var before = tenant.contact();
    var after = typed.cleaned();
    if (!before.equals(after)) {
      tenant.changeContact(after);
      audit.record(
          user.userId(), "CONTACT_CHANGED", Map.of("fields", audit.changedFields(before, after)));
    }
    return after;
  }
}
