package vn.omnistock.tenancy;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Giữ lại bản trước và sau của mỗi lần đổi cấu hình. Quy tắc: docs/specs/TEN-18. */
public interface ConfigHistory {
  /**
   * Giữ phần này tới hết transaction. Gọi <b>trước</b> khi đọc giá trị cũ, nếu không hai người đổi
   * cùng lúc sẽ ghi sai "trước".
   */
  void lock(ConfigKey key, @Nullable UUID storeId);

  /** Gọi trong transaction của chính việc đổi, trước khi ghi nhật ký. Giống nhau thì không ghi. */
  void record(CurrentUser user, ConfigKey key, @Nullable UUID storeId, Object before, Object after);
}
