package vn.omnistock.dining.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.ConfigProblem;
import vn.omnistock.tenancy.CurrentUser;

/** Sơ đồ bàn: chỉ chép sang nơi chưa có bàn (docs/specs/TEN-17, quy tắc 3). */
@Component
@RequiredArgsConstructor
class DiningConfigParts implements ConfigParts {
  /** Không có mã bàn, mã QR hay khách đang ngồi. */
  record TableLook(
      String area,
      String name,
      int position,
      boolean active,
      long surcharge,
      long hourlyRate,
      int minuteStep) {
    static TableLook of(DiningTable table) {
      return new TableLook(
          table.area(),
          table.name(),
          table.position(),
          table.active(),
          table.surcharge(),
          table.hourlyRate(),
          table.minuteStep());
    }
  }

  record Room(List<TableLook> tables) {}

  private final DiningTableRepository tables;
  private final DiningService dining;

  @Override
  public List<ConfigPart<?>> all() {
    return List.of(new TablesPart(tables, dining));
  }

  private record TablesPart(DiningTableRepository tables, DiningService dining)
      implements ConfigPart<Room> {
    @Override
    public ConfigKey key() {
      return ConfigKey.TABLES;
    }

    @Override
    public Class<Room> type() {
      return Room.class;
    }

    @Override
    public Room read(@Nullable UUID storeId) {
      return new Room(
          tables
              .findAllByStoreIdOrderByPositionAscNameAscIdAsc(Objects.requireNonNull(storeId))
              .stream()
              .map(TableLook::of)
              .toList());
    }

    @Override
    public List<ConfigLine> lines(Room from, Room to) {
      if (from.equals(to)) {
        return List.of();
      }
      var old = counts(from);
      var now = counts(to);
      var areas = new TreeSet<>(old.keySet());
      areas.addAll(now.keySet());
      return areas.stream()
          .flatMap(area -> ConfigLine.of("TABLES", area, old.get(area), now.get(area)))
          .toList();
    }

    private static Map<String, Long> counts(Room room) {
      return room.tables().stream()
          .collect(Collectors.groupingBy(TableLook::area, TreeMap::new, Collectors.counting()));
    }

    /** Mẫu không có bàn nào thì không có gì để chép. */
    @Override
    public Room copied(Room source, Room target) {
      var used = source.tables().stream().filter(TableLook::active).toList();
      return used.isEmpty() ? target : new Room(used);
    }

    @Override
    public @Nullable ConfigProblem problem(Room now, Room wanted) {
      return now.tables().isEmpty() || now.equals(wanted) ? null : ConfigProblem.TABLES_EXIST;
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Room wanted) {
      for (var table : wanted.tables()) {
        var id = UUID.randomUUID();
        dining.saveTable(
            user,
            Objects.requireNonNull(storeId),
            id,
            new TableView(
                id,
                table.area(),
                table.name(),
                table.position(),
                true,
                table.surcharge(),
                table.hourlyRate(),
                table.minuteStep(),
                null));
      }
    }
  }
}
