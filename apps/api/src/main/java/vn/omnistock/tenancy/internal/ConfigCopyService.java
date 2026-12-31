package vn.omnistock.tenancy.internal;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigProblem;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.internal.ConfigBook.Plan;
import vn.omnistock.tenancy.internal.ConfigCopy.Order;
import vn.omnistock.tenancy.internal.ConfigVersion.Origin;

/** Chép cấu hình từ một cửa hàng sang các cửa hàng khác. Quy tắc: docs/specs/TEN-17. */
@Service
@RequiredArgsConstructor
class ConfigCopyService {
  /** {@code changes} trống là đã giống; có {@code problem} thì chưa chép được phần này. */
  record PartDifference(
      ConfigKey part, List<ConfigLine> changes, @Nullable ConfigProblem problem) {}

  record StoreDifference(UUID storeId, List<PartDifference> parts) {}

  /** {@code stamp}: gửi lại khi chép, để biết mẫu và nơi nhận chưa ai đổi. */
  record ConfigCopyPreview(List<StoreDifference> stores, String stamp) {}

  private final ConfigCopyRepository copies;
  private final ConfigBook book;
  private final ConfigHistory history;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public ConfigCopyPreview preview(CurrentUser user, Order order) {
    requireOwn(user, order);
    var plans = plans(order);
    return new ConfigCopyPreview(
        order.storeIds().stream()
            .map(store ->
                new StoreDifference(
                    store,
                    plans.stream()
                        .filter(p -> store.equals(p.storeId()))
                        .map(p -> new PartDifference(p.part().key(), p.lines(), p.problem()))
                        .toList()))
            .toList(),
        stamp(plans));
  }

  /** Cùng được hoặc cùng không. Gửi lại cùng mã thì không chép lần hai, kể cả khi mẫu đã đổi. */
  @Transactional
  public void copy(CurrentUser user, UUID id, Order order, String stamp) {
    requireOwn(user, order);
    for (var store : order.storeIds()) {
      order.parts().forEach(part -> history.lock(part, store));
    }
    var done = copies.findById(id);
    if (done.isPresent()) {
      if (!done.get().is(order)) {
        throw BusinessException.conflict("COPY_REUSED", "Yêu cầu này đã gửi với nội dung khác");
      }
      return;
    }
    for (var store : order.storeIds()) {
      order.parts().forEach(part -> book.part(part).hold(store));
    }
    var plans = plans(order);
    if (!stamp(plans).equals(stamp)) {
      throw ConfigBook.changed();
    }
    plans.stream()
        .map(Plan::problem)
        .filter(Objects::nonNull)
        .findFirst()
        .ifPresent(problem -> {
          throw problem.refusal();
        });
    copies.save(new ConfigCopy(id, order, user.userId()));
    if (plans.stream().allMatch(Plan::same)) {
      return;
    }
    ConfigRecorder.because(Origin.COPIED, () -> plans.forEach(p -> p.apply(user)));
    audit.record(
        user.userId(),
        "CONFIG_COPIED",
        Map.of(
            "fromStoreId", order.fromStoreId(),
            "storeIds", order.storeIds(),
            "parts", order.parts()));
  }

  private void requireOwn(CurrentUser user, Order order) {
    user.require(Role.OWNER);
    stores.requireAccess(user, order.fromStoreId());
    order.storeIds().forEach(store -> stores.requireAccess(user, store));
  }

  private List<Plan<?>> plans(Order order) {
    var plans = new ArrayList<Plan<?>>();
    for (var store : order.storeIds()) {
      for (var part : order.parts()) {
        plans.add(book.copying(part, order.fromStoreId(), store));
      }
    }
    return plans;
  }

  private String stamp(List<Plan<?>> plans) {
    return book.stamp(plans.stream().map(p -> List.of(p.now(), p.wanted())).toList());
  }
}
