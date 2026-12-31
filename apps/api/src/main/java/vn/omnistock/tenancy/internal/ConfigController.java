package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.internal.ConfigCopy.Order;
import vn.omnistock.tenancy.internal.ConfigCopyService.ConfigCopyPreview;
import vn.omnistock.tenancy.internal.ConfigVersionService.ConfigDifference;
import vn.omnistock.tenancy.internal.ConfigVersionService.ConfigRestored;
import vn.omnistock.tenancy.internal.ConfigVersionService.ConfigVersionPage;

/** Dựng cửa hàng, lịch sử và chép cấu hình (docs/specs/TEN-16, TEN-18, TEN-17). */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class ConfigController {
  private final ConfigVersionService versions;
  private final ConfigCopyService copies;
  private final Milestones milestones;

  /** {@code reached}: các mốc cửa hàng này đã qua. */
  record SetupView(List<SetupProgress.Step> reached) {}

  /**
   * @param versionId trả về như trước lần đổi này
   * @param stamp dấu nhận lúc xem chỗ khác nhau
   * @param keep tên các mức muốn giữ như bây giờ; chỉ dùng cho mức nghiệp vụ
   */
  record ConfigRestoreRequest(
      @NotNull UUID versionId,
      @NotBlank @Size(max = 64) String stamp,
      @NotNull @Size(max = 200) List<@NotBlank @Size(max = 60) String> keep) {}

  record ConfigCopyOrder(
      @NotNull UUID fromStoreId,
      @NotEmpty @Size(max = 10) List<@NotNull UUID> storeIds,
      @NotEmpty @Size(max = 20) List<@NotNull ConfigKey> parts) {
    @AssertTrue(message = "chi nhánh mẫu không được nằm trong số nhận")
    boolean isSourceApart() {
      return storeIds == null || !storeIds.contains(fromStoreId);
    }

    @AssertTrue(message = "phần này dùng chung cả cửa hàng nên không chép được")
    boolean isPerStore() {
      return parts == null || parts.stream().allMatch(p -> p == null || p.ofStore());
    }

    Order order() {
      return new Order(fromStoreId, storeIds, parts);
    }
  }

  record ConfigCopyRequest(
      @NotNull @Valid ConfigCopyOrder order, @NotBlank @Size(max = 64) String stamp) {}

  @GetMapping("/setup-progress")
  SetupView getSetupProgress(CurrentUser user) {
    return new SetupView(milestones.mine(user));
  }

  /** {@code storeId} trống: cả cửa hàng và mọi cửa hàng. {@code part} trống: mọi phần. */
  @GetMapping("/config-versions")
  ConfigVersionPage listConfigVersions(
      CurrentUser user,
      @RequestParam(required = false) @Nullable UUID storeId,
      @RequestParam(required = false) @Nullable Set<ConfigKey> part,
      @RequestParam(required = false) @Nullable UUID after) {
    return versions.list(user, storeId, part == null ? Set.of() : part, after);
  }

  @GetMapping("/config-versions/{id}/difference")
  ConfigDifference getConfigDifference(CurrentUser user, @PathVariable UUID id) {
    return versions.difference(user, id);
  }

  @PutMapping("/config-restores/{id}")
  ConfigRestored putConfigRestore(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody ConfigRestoreRequest body) {
    return versions.restore(user, id, body.versionId(), body.stamp(), body.keep());
  }

  /** Chỉ xem, không ghi gì. */
  @PostMapping("/config-copies/preview")
  ConfigCopyPreview postConfigCopyPreview(
      CurrentUser user, @Valid @RequestBody ConfigCopyOrder order) {
    return copies.preview(user, order.order());
  }

  @PutMapping("/config-copies/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putConfigCopy(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody ConfigCopyRequest body) {
    copies.copy(user, id, body.order().order(), body.stamp());
  }
}
