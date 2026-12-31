package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.internal.SettingService.Change;
import vn.omnistock.tenancy.internal.SettingService.SettingView;

@RestController
@RequiredArgsConstructor
class SettingController {
  private final SettingService settings;
  private final StoreDirectory stores;

  record SettingChange(@NotNull Setting name, @Nullable Long value) {}

  /** {@code storeId} trống: mức của cả quán. */
  record SettingsRequest(
      @Nullable UUID storeId,
      @NotEmpty @Size(max = 100) List<@Valid @NotNull SettingChange> changes) {}

  /** Từ 0 giờ tới 11 giờ trưa: muộn hơn thì "ngày" không còn giống ngày của ai nữa. */
  record DayCloseRequest(@NotNull @Min(0) @Max(11) Integer hour) {}

  /**
   * {@code hidden}: các phần cửa hàng không dùng. Những mức màn hình của nhân viên cần để nói đúng.
   * Không có ngưỡng cảnh báo. {@code guestInvoiceHours}: 0 là phiếu không có mã QR lấy hóa đơn.
   */
  record StoreRules(
      int kitchenUndoMinutes,
      int bookingShownHours,
      int returnDays,
      int expirySoonDays,
      int webOrderWaitsMinutes,
      int guestDetailsKeptDays,
      long pettyCash,
      boolean cookStart,
      boolean serveFirst,
      boolean closeWhenPaid,
      int guestInvoiceHours,
      List<Setting> hidden) {}

  @GetMapping("/api/v1/settings")
  List<SettingView> listSettings(CurrentUser user) {
    return settings.list(user);
  }

  @PutMapping("/api/v1/settings")
  List<SettingView> putSettings(CurrentUser user, @Valid @RequestBody SettingsRequest request) {
    return settings.change(
        user,
        request.storeId(),
        request.changes().stream().map(c -> new Change(c.name(), c.value())).toList());
  }

  @PutMapping("/api/v1/day-close")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putDayClose(CurrentUser user, @Valid @RequestBody DayCloseRequest request) {
    settings.closeDaysAt(user, request.hour());
  }

  @GetMapping("/api/v1/stores/{storeId}/rules")
  StoreRules getStoreRules(CurrentUser user, @PathVariable UUID storeId) {
    stores.requireAccess(user, storeId);
    var now = settings.at(storeId);
    return new StoreRules(
        now.count(Setting.KITCHEN_UNDO),
        now.count(Setting.BOOKING_SHOWN),
        now.count(Setting.RETURN_BY_CASHIER),
        now.count(Setting.EXPIRY_SOON),
        now.count(Setting.WEB_ORDER_WAITS),
        now.count(Setting.GUEST_DETAILS_KEPT),
        now.amount(Setting.PETTY_CASH),
        now.on(Setting.COOK_START),
        now.on(Setting.SERVE_FIRST),
        now.on(Setting.CLOSE_WHEN_PAID),
        now.on(Setting.INVOICE_BY_GUEST) ? now.count(Setting.INVOICE_GUEST_HOURS) : 0,
        settings.hiddenParts(user, storeId));
  }
}
