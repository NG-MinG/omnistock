package vn.omnistock.tenancy.internal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.TenantContext;
import vn.omnistock.tenancy.internal.ConfigVersion.Origin;

@Service
@RequiredArgsConstructor
class ConfigRecorder implements ConfigHistory {
  private static final ScopedValue<Origin> ORIGIN = ScopedValue.newInstance();

  private final ConfigVersionRepository versions;
  private final JsonMapper json;

  /** Mọi thay đổi trong {@code work} được ghi là vì {@code origin}, không phải tự sửa. */
  static void because(Origin origin, Runnable work) {
    ScopedValue.where(ORIGIN, origin).run(work);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void lock(ConfigKey key, @Nullable UUID storeId) {
    versions.lock(TenantContext.current().orElseThrow() + ":" + storeId + ":" + key);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void record(
      CurrentUser user, ConfigKey key, @Nullable UUID storeId, Object before, Object after) {
    if (before.equals(after)) {
      return;
    }
    versions.save(
        new ConfigVersion(
            ORIGIN.orElse(Origin.EDITED),
            key,
            storeId,
            json.writeValueAsString(before),
            json.writeValueAsString(after),
            user.userId()));
  }
}
