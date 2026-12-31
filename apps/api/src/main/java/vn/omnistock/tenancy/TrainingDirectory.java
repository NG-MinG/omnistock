package vn.omnistock.tenancy;

import java.util.Optional;
import java.util.UUID;

/**
 * Cho module khác biết một cửa hàng có phải cửa hàng tập huấn không (docs/specs/TEN-5-tap-huan).
 */
public interface TrainingDirectory {
  /** Cửa hàng thật mà {@code tenantId} chép từ đó. Gọi khi chưa có transaction. */
  Optional<UUID> realShopOf(UUID tenantId);
}
