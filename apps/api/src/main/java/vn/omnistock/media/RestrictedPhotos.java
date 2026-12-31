package vn.omnistock.media;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Ảnh chỉ người có quyền mới xem được. Module gọi tự kiểm quyền trước, cả lúc lưu lẫn lúc đọc;
 * đường đọc công khai không tới được những ảnh này.
 */
public interface RestrictedPhotos {
  /** Ghi kho tệp là gọi mạng nên không gọi trong transaction. Cùng ảnh luôn ra cùng mã. */
  UUID save(CurrentUser user, InputStream jpeg) throws IOException;

  boolean exists(UUID id);

  /** {@code size}: {@code small} hoặc {@code large}. Cũng gọi mạng. */
  byte[] read(UUID tenantId, UUID id, String size);
}
