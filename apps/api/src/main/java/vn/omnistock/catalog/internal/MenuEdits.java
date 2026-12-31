package vn.omnistock.catalog.internal;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.internal.MenuService.Saved;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;

/** Cách lưu chung cho mọi mục dùng chung cả cửa hàng: quyền, phiên bản, nhật ký. */
@Component
@RequiredArgsConstructor
class MenuEdits {
  private final GoodsRules rules;
  private final AuditLog audit;

  /**
   * Tạo hoặc sửa một mục. Gửi lại đúng nội dung thì không đổi gì; sửa từ bản cũ thì bị từ chối. Hai
   * lần sửa chồng nhau cùng qua được bước so phiên bản sẽ bị {@code @Version} chặn khi ghi.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public <E extends Editable<V>, V extends Editable.View<V>> Saved<V> save(
      CurrentUser user,
      String type,
      JpaRepository<E, UUID> repository,
      Function<UUID, E> factory,
      UUID id,
      V request) {
    rules.requireSharedMenuEditor(user);
    var existing = repository.findById(id);
    var entity = existing.orElseGet(() -> factory.apply(id));
    @Nullable V before = existing.map(Editable::view).orElse(null);
    if (before != null) {
      if (before.equals(request.normalized(id, before.version()))) {
        return new Saved<>(before, before);
      }
      if (!Objects.equals(before.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa mục này, hãy tải lại");
      }
    }
    entity.apply(request.normalized(id, null));
    if (before == null) {
      repository.save(entity);
    }
    repository.flush();
    V after = entity.view();
    if (before == null) {
      audit.record(user.userId(), type + "_CREATED", Map.of("id", id, "to", after));
    } else {
      audit.record(user.userId(), type + "_CHANGED", Map.of("id", id, "from", before, "to", after));
    }
    return new Saved<>(before, after);
  }
}
