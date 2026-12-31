package vn.omnistock.tenancy;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Mỗi module tự khai báo phần cấu hình của mình, để tenancy trả về và chép mà không đọc bảng của
 * module khác (docs/specs/TEN-18, TEN-17). Phần nào đổi thì service của nó tự ghi {@link
 * ConfigHistory}.
 *
 * @param <T> cả phần trong một record. Bản cũ nằm ở database dạng JSON, nên chỉ thêm trường, không
 *     đổi tên
 */
public interface ConfigPart<T> {
  /**
   * @param skipped tên các dòng nay không dùng được nữa nên bị bỏ
   */
  record Usable<T>(T value, List<String> skipped) {}

  ConfigKey key();

  Class<T> type();

  /** {@code storeId} trống là phần của cả cửa hàng. */
  T read(@Nullable UUID storeId);

  List<ConfigLine> lines(T from, T to);

  /** Bỏ những gì không theo được bản cũ. {@code keep}: các dòng người dùng muốn giữ như bây giờ. */
  default Usable<T> restored(@Nullable UUID storeId, T now, T old, List<String> keep) {
    return new Usable<>(old, List.of());
  }

  /** Giá trị cửa hàng nhận sẽ có, giữ lại thứ không chép. */
  default T copied(T source, T target) {
    return source;
  }

  default @Nullable ConfigProblem problem(T now, T wanted) {
    return null;
  }

  /**
   * Khóa trước những dòng mà việc khác (như khách đang đặt đơn) giữ trong lúc chờ nhật ký. Gọi cho
   * mọi phần trước khi áp phần đầu tiên, vì áp xong một phần là đã giữ khóa nhật ký.
   */
  default void hold(UUID storeId) {}

  /** Đi qua đúng đường lưu thường ngày, nên có đủ kiểm quyền, giới hạn, nhật ký và lịch sử. */
  void apply(CurrentUser user, @Nullable UUID storeId, T wanted);
}
