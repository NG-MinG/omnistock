package vn.omnistock.catalog.internal;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Mục danh sách hàng sửa bằng cách gửi lại toàn bộ nội dung {@code V}. */
interface Editable<V extends Editable.View<V>> {
  V view();

  void apply(V wanted);

  interface View<V> {
    @Nullable Integer version();

    /** Chuẩn hóa nội dung client gửi để so được với {@link Editable#view()}. */
    V normalized(UUID id, @Nullable Integer version);
  }
}
