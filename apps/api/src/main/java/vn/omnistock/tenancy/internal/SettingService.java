package vn.omnistock.tenancy.internal;

import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Setting.Group;
import vn.omnistock.tenancy.Setting.Unit;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.TenantContext;

/** Quy tắc: docs/specs/TEN-9-cau-hinh. */
@Service
@RequiredArgsConstructor
class SettingService implements Settings {
  /**
   * @param shop mức của cả cửa hàng, trống là dùng {@code standard}
   * @param stores mức riêng từng cửa hàng người này được vào
   */
  record SettingView(
      Setting name,
      Group group,
      Unit unit,
      long standard,
      long min,
      long max,
      boolean shopWide,
      @Nullable Long shop,
      List<StoreLevel> stores) {}

  record StoreLevel(UUID storeId, long value) {}

  /** {@code value} trống: bỏ mức riêng, dùng lại mức ở trên. */
  record Change(Setting name, @Nullable Long value) {}

  private record Written(Change change, @Nullable Long before) {}

  record DayClose(int hour) {}

  /** Tên là chữ, vì bản cũ có thể nhắc tới mức nay không còn (docs/specs/TEN-18, quy tắc 8). */
  record Levels(SortedMap<String, Long> values) {
    static Levels of(Collection<SettingValue> rows) {
      var own = new TreeMap<String, Long>();
      for (var row : rows) {
        if (row.value() != null) {
          own.put(row.name().name(), row.value());
        }
      }
      return new Levels(own);
    }
  }

  private final SettingValueRepository values;
  private final StoreDirectory stores;
  private final TenantRepository tenants;
  private final ConfigHistory history;
  private final AuditLog audit;

  @Override
  @Transactional(readOnly = true)
  public InForce at(UUID storeId) {
    var inForce = new EnumMap<Setting, Long>(Setting.class);
    for (var row : values.inForceAt(storeId)) {
      var value = Objects.requireNonNull(row.value());
      if (row.storeId() != null) {
        inForce.put(row.name(), value);
      } else {
        inForce.putIfAbsent(row.name(), value);
      }
    }
    return new InForce(inForce);
  }

  @Override
  @Transactional(readOnly = true)
  public InForce ofShop() {
    return new InForce(
        values.findAllByStoreIdIsNull().stream()
            .filter(v -> v.value() != null)
            .collect(Collectors.toMap(SettingValue::name, v -> Objects.requireNonNull(v.value()))));
  }

  /**
   * Các phần không hiện ở cửa hàng. Mức mặc định của chúng theo ngành (docs/specs/TEN-8), nên phải
   * hỏi ở đây chứ không qua {@link #at}.
   */
  @Transactional(readOnly = true)
  public List<Setting> hiddenParts(CurrentUser user, UUID storeId) {
    var own = at(storeId).own();
    var line = lineOf(user);
    return Setting.all().stream()
        .filter(s -> s.group() == Group.FEATURE)
        .filter(s -> own.getOrDefault(s, BusinessLine.standard(line, s)) == 0)
        .toList();
  }

  private @Nullable BusinessLine lineOf(CurrentUser user) {
    return tenants.findById(user.tenantId()).map(Tenant::line).orElse(null);
  }

  /** Quản lý xem được để hiểu vì sao bị chặn, trừ ngưỡng cảnh báo: họ có thể là người bị báo. */
  @Transactional(readOnly = true)
  public List<SettingView> list(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    return views(user);
  }

  @Transactional
  public List<SettingView> change(CurrentUser user, @Nullable UUID storeId, List<Change> changes) {
    user.require(Role.OWNER);
    if (storeId != null) {
      stores.requireAccess(user, storeId);
    }
    changes.forEach(c -> requireAllowed(c, storeId));
    history.lock(ConfigKey.LEVELS, storeId);
    Map<Setting, SettingValue> known =
        rowsAt(storeId).stream().collect(Collectors.toMap(SettingValue::name, Function.identity()));
    var before = Levels.of(known.values());
    var written = new ArrayList<Written>();
    for (var change : changes) {
      var row = known.computeIfAbsent(change.name(), n -> new SettingValue(storeId, n));
      var old = row.value();
      if (!Objects.equals(old, change.value())) {
        row.change(change.value());
        known.put(change.name(), values.saveAndFlush(row));
        written.add(new Written(change, old));
      }
    }
    history.record(user, ConfigKey.LEVELS, storeId, before, Levels.of(known.values()));
    written.forEach(w -> record(user, storeId, w.change(), w.before()));
    return views(user);
  }

  /** Mức đặt riêng ở phạm vi này, không gồm mức theo từ trên. */
  @Transactional(readOnly = true)
  public Levels own(@Nullable UUID storeId) {
    return Levels.of(rowsAt(storeId));
  }

  private List<SettingValue> rowsAt(@Nullable UUID storeId) {
    return storeId == null ? values.findAllByStoreIdIsNull() : values.findAllByStoreId(storeId);
  }

  @Transactional(readOnly = true)
  public DayClose dayClose() {
    var tenantId = TenantContext.current().orElseThrow();
    return new DayClose(tenants.findById(tenantId).orElseThrow().dayClosesAt());
  }

  /** Chỉ áp cho giao dịch từ lúc này; ngày đã ghi vào từng dòng thì giữ nguyên. */
  @Transactional
  public void closeDaysAt(CurrentUser user, int hour) {
    user.require(Role.OWNER);
    history.lock(ConfigKey.DAY_CLOSE, null);
    var tenant = tenants.findAndLockById(user.tenantId()).orElseThrow(BusinessException::notFound);
    int before = tenant.dayClosesAt();
    if (before == hour) {
      return;
    }
    tenant.closeDaysAt(hour);
    history.record(user, ConfigKey.DAY_CLOSE, null, new DayClose(before), new DayClose(hour));
    audit.record(user.userId(), "DAY_CLOSE_CHANGED", Map.of("from", before, "to", hour));
  }

  static void requireAllowed(Change change, @Nullable UUID storeId) {
    var setting = change.name();
    if (storeId != null && setting.shopWide()) {
      throw BusinessException.conflict(
          "SETTING_SHOP_WIDE", "Mức này dùng chung cho mọi chi nhánh, không đặt riêng được");
    }
    if (change.value() != null && !setting.allows(change.value())) {
      throw BusinessException.conflict(
          "SETTING_OUT_OF_RANGE",
          "Chỉ đặt được từ %d tới %d".formatted(setting.min(), setting.max()));
    }
  }

  private void record(
      CurrentUser user, @Nullable UUID storeId, Change change, @Nullable Long before) {
    var details = new HashMap<String, Object>();
    details.put("name", change.name());
    details.put("from", before == null ? "STANDARD" : before);
    details.put("to", change.value() == null ? "STANDARD" : change.value());
    if (storeId != null) {
      details.put("storeId", storeId);
    }
    audit.record(user.userId(), "SETTING_CHANGED", details);
  }

  private List<SettingView> views(CurrentUser user) {
    var line = lineOf(user);
    var rows =
        values.findAll().stream()
            .filter(v -> v.value() != null)
            .collect(Collectors.groupingBy(SettingValue::name));
    return Setting.all().stream()
        .filter(s -> user.role() == Role.OWNER || s.group() != Group.ALERT)
        .map(s -> view(user, s, line, rows.getOrDefault(s, List.of())))
        .toList();
  }

  private static SettingView view(
      CurrentUser user, Setting setting, @Nullable BusinessLine line, List<SettingValue> rows) {
    Long shop = null;
    var own = new ArrayList<StoreLevel>();
    for (var row : rows) {
      var value = Objects.requireNonNull(row.value());
      var storeId = row.storeId();
      if (storeId == null) {
        shop = value;
      } else if (user.canAccessStore(storeId)) {
        own.add(new StoreLevel(storeId, value));
      }
    }
    return new SettingView(
        setting,
        setting.group(),
        setting.unit(),
        BusinessLine.standard(line, setting),
        setting.min(),
        setting.max(),
        setting.shopWide(),
        shop,
        List.copyOf(own));
  }
}
