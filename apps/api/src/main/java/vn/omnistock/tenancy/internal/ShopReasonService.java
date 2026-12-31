package vn.omnistock.tenancy.internal;

import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.internal.ShopReason.Use;

/** Quy tắc: docs/specs/TEN-10-ly-do-rieng. */
@Service
@RequiredArgsConstructor
class ShopReasonService {
  /** Việc không có trong danh sách là cửa hàng chưa thêm lý do nào cho nó. */
  record ShopReasons(Use usedFor, List<String> labels) {}

  record Reasons(Map<Use, List<String>> labels) {}

  private final ShopReasonRepository reasons;
  private final ConfigHistory history;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<ShopReasons> list() {
    return reasons.findAll().stream()
        .filter(r -> !r.labels().isEmpty())
        .map(r -> new ShopReasons(r.usedFor(), r.labels()))
        .sorted(Comparator.comparing(ShopReasons::usedFor))
        .toList();
  }

  @Transactional
  public List<ShopReasons> change(CurrentUser user, Use usedFor, List<String> labels) {
    return changeAll(user, Map.of(usedFor, labels));
  }

  /** Việc không có trong {@code wanted} thì giữ nguyên. */
  @Transactional
  public List<ShopReasons> changeAll(CurrentUser user, Map<Use, List<String>> wanted) {
    user.require(Role.OWNER);
    history.lock(ConfigKey.REASONS, null);
    var before = all();
    var after = new EnumMap<Use, List<String>>(Use.class);
    after.putAll(before.labels());
    after.putAll(wanted);
    var changed = after.keySet().stream().filter(use -> differs(before, after, use)).toList();
    for (var use : changed) {
      var row = reasons.findByUsedFor(use).orElseGet(() -> new ShopReason(use));
      row.change(labels(after, use));
      reasons.saveAndFlush(row);
    }
    history.record(user, ConfigKey.REASONS, null, before, all());
    for (var use : changed) {
      audit.record(
          user.userId(),
          "REASONS_CHANGED",
          Map.of("usedFor", use, "from", labels(before.labels(), use), "to", labels(after, use)));
    }
    return list();
  }

  /** Việc chưa có lý do riêng thì không có mặt. */
  @Transactional(readOnly = true)
  public Reasons all() {
    var labels = new EnumMap<Use, List<String>>(Use.class);
    list().forEach(r -> labels.put(r.usedFor(), r.labels()));
    return new Reasons(labels);
  }

  private static boolean differs(Reasons before, Map<Use, List<String>> after, Use use) {
    return !labels(before.labels(), use).equals(labels(after, use));
  }

  static List<String> labels(Map<Use, List<String>> all, Use use) {
    return all.getOrDefault(use, List.of());
  }
}
