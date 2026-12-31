package vn.omnistock.tenancy.internal;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.internal.SettingService.Change;
import vn.omnistock.tenancy.internal.SettingService.DayClose;
import vn.omnistock.tenancy.internal.SettingService.Levels;
import vn.omnistock.tenancy.internal.ShopReason.Use;
import vn.omnistock.tenancy.internal.ShopReasonService.Reasons;

@Component
@RequiredArgsConstructor
class TenancyConfigParts implements ConfigParts {
  private final SettingService settings;
  private final ShopReasonService reasons;

  @Override
  public List<ConfigPart<?>> all() {
    return List.of(new LevelsPart(settings), new DayClosePart(settings), new ReasonsPart(reasons));
  }

  private record LevelsPart(SettingService settings) implements ConfigPart<Levels> {
    @Override
    public ConfigKey key() {
      return ConfigKey.LEVELS;
    }

    @Override
    public Class<Levels> type() {
      return Levels.class;
    }

    @Override
    public Levels read(@Nullable UUID storeId) {
      return settings.own(storeId);
    }

    @Override
    public List<ConfigLine> lines(Levels from, Levels to) {
      return names(from, to).stream()
          .flatMap(n -> ConfigLine.of(n, from.values().get(n), to.values().get(n)))
          .toList();
    }

    @Override
    public Usable<Levels> restored(
        @Nullable UUID storeId, Levels now, Levels old, List<String> keep) {
      var skipped =
          old.values().entrySet().stream()
              .filter(e -> !allowed(e, storeId))
              .map(Map.Entry::getKey)
              .toList();
      var wanted = new TreeMap<>(old.values());
      Stream.concat(skipped.stream(), keep.stream())
          .forEach(name -> {
            var current = now.values().get(name);
            if (current == null) {
              wanted.remove(name);
            } else {
              wanted.put(name, current);
            }
          });
      return new Usable<>(new Levels(wanted), skipped);
    }

    /** Mức nay đã bỏ, đã đổi giới hạn, hay nay chỉ đặt chung được. */
    private static boolean allowed(Map.Entry<String, Long> level, @Nullable UUID storeId) {
      return Setting.all().stream()
          .filter(s -> s.name().equals(level.getKey()))
          .anyMatch(s -> s.allows(level.getValue()) && !(storeId != null && s.shopWide()));
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Levels wanted) {
      var changes = new ArrayList<Change>();
      for (var name : names(read(storeId), wanted)) {
        changes.add(new Change(Setting.valueOf(name), wanted.values().get(name)));
      }
      settings.change(user, storeId, changes);
    }

    private static TreeSet<String> names(Levels one, Levels other) {
      var names = new TreeSet<>(one.values().keySet());
      names.addAll(other.values().keySet());
      return names;
    }
  }

  private record DayClosePart(SettingService settings) implements ConfigPart<DayClose> {
    @Override
    public ConfigKey key() {
      return ConfigKey.DAY_CLOSE;
    }

    @Override
    public Class<DayClose> type() {
      return DayClose.class;
    }

    @Override
    public DayClose read(@Nullable UUID storeId) {
      return settings.dayClose();
    }

    @Override
    public List<ConfigLine> lines(DayClose from, DayClose to) {
      return ConfigLine.of("HOUR", from.hour(), to.hour()).toList();
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, DayClose wanted) {
      settings.closeDaysAt(user, wanted.hour());
    }
  }

  private record ReasonsPart(ShopReasonService reasons) implements ConfigPart<Reasons> {
    @Override
    public ConfigKey key() {
      return ConfigKey.REASONS;
    }

    @Override
    public Class<Reasons> type() {
      return Reasons.class;
    }

    @Override
    public Reasons read(@Nullable UUID storeId) {
      return reasons.all();
    }

    @Override
    public List<ConfigLine> lines(Reasons from, Reasons to) {
      return Stream.of(Use.values())
          .flatMap(use -> ConfigLine.of(use.name(), joined(from, use), joined(to, use)))
          .toList();
    }

    private static @Nullable String joined(Reasons reasons, Use use) {
      var labels = ShopReasonService.labels(reasons.labels(), use);
      return labels.isEmpty() ? null : String.join(", ", labels);
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Reasons wanted) {
      var all = new EnumMap<Use, List<String>>(Use.class);
      for (var use : Use.values()) {
        all.put(use, ShopReasonService.labels(wanted.labels(), use));
      }
      reasons.changeAll(user, all);
    }
  }
}
