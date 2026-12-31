package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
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
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.internal.ConfigVersion.Cause;
import vn.omnistock.tenancy.internal.ConfigVersion.Origin;

/**
 * Xem lịch sử cấu hình và trả về. Quy tắc: docs/specs/TEN-18. Chỉ chủ cửa hàng: trong đó có ngưỡng
 * cảnh báo mà quản lý không được thấy.
 */
@Service
@RequiredArgsConstructor
class ConfigVersionService {
  static final int PAGE = 30;

  /** Mã nhỏ hơn mọi mã, giờ lớn hơn mọi giờ: đọc từ dòng mới nhất. */
  private static final UUID NOBODY = new UUID(0, 0);

  private static final Instant FAR = Instant.parse("9999-01-01T00:00:00Z");

  /**
   * @param storeId trống là cả cửa hàng
   * @param actorName trống: người ngoài cửa hàng, như đại lý mở cửa hàng từ mẫu
   */
  record ConfigVersionView(
      UUID id,
      ConfigKey part,
      @Nullable UUID storeId,
      @Nullable String storeName,
      Cause cause,
      @Nullable String actorName,
      Instant changedAt,
      List<ConfigLine> changes) {}

  /** {@code next} trống là đã hết. */
  record ConfigVersionPage(List<ConfigVersionView> versions, @Nullable UUID next) {}

  /**
   * Từ bây giờ tới như trước lần đổi đó.
   *
   * @param skipped các mức của bản cũ nay không đặt được nữa
   * @param problem vì sao chưa trả về được
   * @param stamp gửi lại khi trả về, để biết giá trị đang dùng chưa ai đổi
   */
  record ConfigDifference(
      ConfigKey part,
      @Nullable UUID storeId,
      List<ConfigLine> changes,
      List<String> skipped,
      @Nullable ConfigProblem problem,
      String stamp) {}

  record ConfigRestored(List<String> skipped) {}

  private final ConfigVersionRepository versions;
  private final ConfigBook book;
  private final ConfigHistory history;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public ConfigVersionPage list(
      CurrentUser user, @Nullable UUID storeId, Set<ConfigKey> parts, @Nullable UUID after) {
    user.require(Role.OWNER);
    if (storeId != null) {
      stores.requireAccess(user, storeId);
    }
    var last = after == null ? null : find(after);
    var found =
        versions.latest(
            parts.isEmpty() ? ConfigKey.withHistory() : parts,
            storeId,
            last == null ? FAR : last.changedAt(),
            last == null ? NOBODY : last.id(),
            Limit.of(PAGE + 1));
    var shown = found.stream().limit(PAGE).toList();
    var people = staff.displayNames(shown.stream().map(ConfigVersion::actorId).distinct().toList());
    var names = stores.names();
    return new ConfigVersionPage(
        shown.stream()
            .map(v ->
                new ConfigVersionView(
                    v.id(),
                    v.part(),
                    v.storeId(),
                    v.storeId() == null ? null : names.get(v.storeId()),
                    v.cause(),
                    people.get(v.actorId()),
                    v.changedAt(),
                    book.lines(v)))
            .toList(),
        found.size() > PAGE ? shown.getLast().id() : null);
  }

  @Transactional(readOnly = true)
  public ConfigDifference difference(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    var version = find(id);
    var plan = book.restoring(version, List.of());
    return new ConfigDifference(
        version.part(),
        version.storeId(),
        plan.lines(),
        plan.skipped(),
        plan.problem(),
        book.stamp(plan.now()));
  }

  /**
   * Trả một phần về như trước lần đổi {@code versionId}. Là một lần đổi mới, không xóa bản nào.
   *
   * @param id mã yêu cầu, cũng là mã của bản mới, nên gửi lại không trả về lần hai
   */
  @Transactional
  public ConfigRestored restore(
      CurrentUser user, UUID id, UUID versionId, String stamp, List<String> keep) {
    user.require(Role.OWNER);
    var version = find(versionId);
    var storeId = version.storeId();
    history.lock(version.part(), storeId);
    var done = versions.findById(id);
    if (done.isPresent()) {
      if (!versionId.equals(done.get().sourceId())) {
        throw BusinessException.conflict("RESTORE_REUSED", "Yêu cầu này đã gửi cho bản khác");
      }
      return new ConfigRestored(book.restoring(version, keep).skipped());
    }
    if (storeId != null) {
      book.part(version.part()).hold(storeId);
    }
    var plan = book.restoring(version, keep);
    if (!book.stamp(plan.now()).equals(stamp)) {
      throw ConfigBook.changed();
    }
    if (plan.same()) {
      return new ConfigRestored(plan.skipped());
    }
    var problem = plan.problem();
    if (problem != null) {
      throw problem.refusal();
    }
    ConfigRecorder.because(new Origin(Cause.RESTORE, id, versionId), () -> plan.apply(user));
    var details = new HashMap<String, Object>();
    details.put("parts", List.of(version.part()));
    if (storeId != null) {
      details.put("storeId", storeId);
    }
    audit.record(user.userId(), "CONFIG_RESTORED", details);
    return new ConfigRestored(plan.skipped());
  }

  private ConfigVersion find(UUID id) {
    return versions.findById(id).orElseThrow(BusinessException::notFound);
  }
}
