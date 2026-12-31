package vn.omnistock.tenancy.internal;

import java.util.HashMap;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Quy tắc: docs/specs/TEN-6. */
@Service
@RequiredArgsConstructor
class LogoService {
  private final TenantRepository tenants;
  private final AuditLog audit;

  /** Ảnh của cửa hàng khác hay không có thật thì khóa ngoại ghép từ chối. */
  @Transactional
  public void change(CurrentUser user, @Nullable UUID photoId) {
    user.require(Role.OWNER);
    var tenant = tenants.findAndLockById(user.tenantId()).orElseThrow(BusinessException::notFound);
    var before = tenant.logoId();
    if (Objects.equals(before, photoId)) {
      return;
    }
    tenant.changeLogo(photoId);
    var change = new HashMap<String, @Nullable UUID>();
    change.put("from", before);
    change.put("to", photoId);
    audit.record(user.userId(), "LOGO_CHANGED", change);
  }
}
