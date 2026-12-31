package vn.omnistock.webshop.internal;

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
import vn.omnistock.tenancy.ConfigProblem;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.webshop.internal.WebShop.FeeBy;
import vn.omnistock.webshop.internal.WebShop.Settings;

/** Chủ, quản lý đặt trang đặt hàng. Quy tắc: docs/specs/ORD-3. */
@Service
@RequiredArgsConstructor
class WebShopService {
  private final WebShopRepository shops;
  private final StoreDirectory stores;
  private final ConfigHistory history;
  private final AuditLog audit;
  private final MapService maps;

  @Transactional(readOnly = true)
  public WebShopView find(CurrentUser user, UUID storeId) {
    requireManager(user, storeId);
    return shops
        .findById(storeId)
        .map(s -> view(user, s))
        .orElseGet(() -> new WebShopView(Settings.CLOSED, null, null, mapProvider()));
  }

  @Transactional
  public WebShopView save(
      CurrentUser user, UUID storeId, Settings wanted, @Nullable Integer version) {
    requireManager(user, storeId);
    history.lock(ConfigKey.WEB_SHOP, storeId);
    var existing = shops.lock(storeId);
    if (existing.isPresent() && existing.get().settings().equals(wanted)) {
      return view(user, existing.get());
    }
    if (!Objects.equals(existing.map(WebShop::version).orElse(null), version)) {
      throw BusinessException.conflict(
          "EDIT_CONFLICT", "Người khác vừa sửa trang đặt hàng, hãy tải lại");
    }
    var before = existing.map(WebShop::settings).orElse(Settings.CLOSED);
    if (needsMaps(before, wanted)) {
      throw ConfigProblem.MAPS_NOT_READY.refusal();
    }
    var shop = existing.orElseGet(() -> new WebShop(storeId, wanted));
    shop.change(wanted);
    var saved = shops.saveAndFlush(shop);
    history.record(user, ConfigKey.WEB_SHOP, storeId, before, wanted);
    audit.record(
        user.userId(),
        "WEB_SHOP_CHANGED",
        Map.of(
            "storeId",
            storeId,
            "accepting",
            wanted.accepting(),
            "delivery",
            wanted.delivery(),
            "booking",
            wanted.booking(),
            "zones",
            wanted.zones().stream().map(z -> z.name() + ": " + z.fee()).toList(),
            "feeBy",
            wanted.feeBy(),
            "place",
            wanted.place() == null ? "" : wanted.place().label(),
            "distanceFees",
            describe(wanted),
            "distanceFeesBefore",
            describe(before)));
    return view(user, saved);
  }

  /** Đang tính theo km từ trước thì giữ được, dù máy chủ vừa mất bản đồ. */
  boolean needsMaps(Settings before, Settings wanted) {
    return wanted.feeBy() == FeeBy.DISTANCE
        && before.feeBy() != FeeBy.DISTANCE
        && mapProvider() == null;
  }

  @Transactional(readOnly = true)
  public Settings current(UUID storeId) {
    return shops.findById(storeId).map(WebShop::settings).orElse(Settings.CLOSED);
  }

  /** Người gọi đã giữ phần này, nên không ai đổi xen vào giữa. */
  @Transactional
  public void replace(CurrentUser user, UUID storeId, Settings wanted) {
    save(user, storeId, wanted, shops.findById(storeId).map(WebShop::version).orElse(null));
  }

  /** Như mã bàn: {@code replaces} không còn là mã hiện tại thì trả mã đang dùng, không đổi nữa. */
  @Transactional
  public WebShopView replaceCode(CurrentUser user, UUID storeId, String replaces) {
    requireManager(user, storeId);
    var shop = shops.lock(storeId).orElseThrow(BusinessException::notFound);
    if (code(user, shop).equals(replaces)) {
      shop.useNewSecret();
      shops.saveAndFlush(shop);
      audit.record(user.userId(), "WEB_SHOP_CODE_CHANGED", Map.of("storeId", storeId));
    }
    return view(user, shop);
  }

  private void requireManager(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WEB_SHOP);
    stores.requireAccess(user, storeId);
  }

  private WebShopView view(CurrentUser user, WebShop shop) {
    return new WebShopView(shop.settings(), code(user, shop), shop.version(), mapProvider());
  }

  private @Nullable String mapProvider() {
    return maps.providerName().orElse(null);
  }

  private static List<String> describe(Settings settings) {
    return settings.distanceFees().stream().map(f -> f.km() + " km: " + f.fee()).toList();
  }

  private static String code(CurrentUser user, WebShop shop) {
    return new PublicCode(user.tenantId(), shop.secret()).text();
  }
}
