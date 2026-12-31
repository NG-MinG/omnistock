package vn.omnistock.stock.internal;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Period;
import vn.omnistock.stock.internal.StockEntry.Kind;
import vn.omnistock.stock.internal.StockEntryRepository.KindTotal;
import vn.omnistock.stock.internal.StockViews.LevelState;
import vn.omnistock.stock.internal.StockViews.StockBarcode;
import vn.omnistock.stock.internal.StockViews.StockCard;
import vn.omnistock.stock.internal.StockViews.StockCardEntry;
import vn.omnistock.stock.internal.StockViews.StockLevelView;
import vn.omnistock.stock.internal.StockViews.StockPack;
import vn.omnistock.stock.internal.StockViews.StockReportRow;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Nguyên liệu, định lượng và các bảng để xem. Quy tắc và quyền: docs/specs/INV-1. */
@Service
@RequiredArgsConstructor
class StockService {
  static final Role[] STOCK_KEEPERS = {Role.OWNER, Role.MANAGER, Role.WAREHOUSE, Role.KITCHEN};
  private static final Set<Kind> MOVED =
      EnumSet.of(Kind.TRANSFERRED_OUT, Kind.TRANSFERRED_IN, Kind.TRANSFER_GAP);

  private final StockItemRepository items;
  private final RecipeRepository recipes;
  private final StockLevelRepository levels;
  private final StockEntryRepository entries;
  private final StockDocumentRepository documents;
  private final StockTransferRepository transfers;
  private final MenuDirectory menu;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  /** Người đếm hàng không được biết trước số sổ. */
  static boolean seesNumbers(CurrentUser user) {
    return user.is(Role.OWNER, Role.MANAGER) && user.has(Right.STOCK_VIEW);
  }

  /** Giá nhập, tiền nợ nhà cung cấp. */
  static boolean seesPrices(CurrentUser user) {
    return user.is(Role.OWNER, Role.MANAGER) && user.has(Right.PURCHASE);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockLevelView> stock(CurrentUser user, UUID storeId) {
    user.require(STOCK_KEEPERS);
    stores.requireAccess(user, storeId);
    var levelByItem =
        levels.findAllByIdStoreId(storeId).stream()
            .collect(Collectors.toMap(l -> l.id().stockItemId(), Function.identity()));
    var packsByItem = packs();
    return items.findAll(Sort.by("name", "id")).stream()
        .map(i -> {
          var level = levelByItem.get(i.id());
          long now = level == null ? 0 : level.onHand();
          return new StockLevelView(
              i.id(),
              i.name(),
              i.unit(),
              i.lowAt(),
              i.active(),
              i.photoId(),
              i.tracksExpiry(),
              i.version(),
              state(now, i.lowAt()),
              seesNumbers(user) ? now : null,
              seesNumbers(user) && level != null ? level.unitCost() : null,
              packsByItem.getOrDefault(i.id(), List.of()));
        })
        .toList();
  }

  private Map<UUID, List<StockPack>> packs() {
    var unitByItem =
        menu.packs().stream()
            .collect(Collectors.toMap(MenuDirectory.Pack::itemId, MenuDirectory.Pack::unit));
    if (unitByItem.isEmpty()) {
      return Map.of();
    }
    return recipes.singles(unitByItem.keySet()).stream()
        .filter(s -> s.quantity() > 1)
        .collect(
            Collectors.groupingBy(
                RecipeRepository.Single::stockItemId,
                Collectors.mapping(
                    s ->
                        new StockPack(
                            Objects.requireNonNull(unitByItem.get(s.recipeId())), s.quantity()),
                    Collectors.collectingAndThen(
                        Collectors.toList(), StockService::largestFirst))));
  }

  /** Hai mặt hàng cùng cỡ thùng thì chỉ cần một dòng để chọn. */
  private static List<StockPack> largestFirst(List<StockPack> packs) {
    var bySize = new TreeMap<Long, StockPack>(Comparator.reverseOrder());
    packs.stream()
        .sorted(Comparator.comparing(StockPack::unit))
        .forEach(p -> bySize.putIfAbsent(p.size(), p));
    return List.copyOf(bySize.values());
  }

  /** Quét khi nhập, xuất, đếm. Chỉ hàng trừ đúng một mục kho mới quy ra được số lượng. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockBarcode> barcodes(CurrentUser user, UUID storeId) {
    user.require(STOCK_KEEPERS);
    stores.requireAccess(user, storeId);
    var codes = menu.barcodes();
    var lineByItem =
        recipes
            .findAllById(codes.stream().map(MenuDirectory.Barcode::itemId).distinct().toList())
            .stream()
            .filter(r -> r.lines().size() == 1)
            .collect(Collectors.toMap(Recipe::id, r -> r.lines().getFirst()));
    return codes.stream()
        .flatMap(c ->
            Stream.ofNullable(lineByItem.get(c.itemId()))
                .map(l -> new StockBarcode(c.code(), l.stockItemId(), l.quantity())))
        .toList();
  }

  private static LevelState state(long onHand, long lowAt) {
    if (onHand <= 0) {
      return LevelState.OUT;
    }
    return onHand <= lowAt ? LevelState.LOW : LevelState.OK;
  }

  /** {@code before}: mã dòng cũ nhất đã hiện; trống là từ dòng mới nhất. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StockCard card(
      CurrentUser user, UUID storeId, UUID stockItemId, @Nullable Long before, int size) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_VIEW);
    stores.requireAccess(user, storeId);
    if (!items.existsById(stockItemId)) {
      throw BusinessException.notFound();
    }
    long onHand =
        levels
            .findById(new StockLevel.Key(storeId, stockItemId))
            .map(StockLevel::onHand)
            .orElse(0L);
    long from = before == null ? Long.MAX_VALUE : before;
    var latest =
        entries.findAllByStoreIdAndStockItemIdAndIdLessThanOrderByIdDesc(
            storeId, stockItemId, from, Limit.of(size));
    var documentById =
        documents
            .findAllById(latest.stream().map(StockEntry::sourceId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(StockDocument::id, Function.identity()));
    var otherStore = otherStores(storeId, latest);
    var names =
        staff.displayNames(
            latest.stream()
                .flatMap(e -> {
                  var document = documentById.get(e.sourceId());
                  return Stream.ofNullable(document == null ? e.actorId() : document.createdBy());
                })
                .distinct()
                .toList());
    var rows = new ArrayList<StockCardEntry>();
    long balance = onHand - entries.sumFrom(storeId, stockItemId, from);
    for (var e : latest) {
      var document = documentById.get(e.sourceId());
      var by = document == null ? e.actorId() : document.createdBy();
      rows.add(
          new StockCardEntry(
              Objects.requireNonNull(e.id()),
              e.kind(),
              e.quantity(),
              balance,
              document == null ? null : document.reason(),
              document == null ? otherStore.get(e.sourceId()) : document.note(),
              by == null ? null : names.get(by),
              e.at()));
      balance -= e.quantity();
    }
    return new StockCard(onHand, rows);
  }

  /** Tên cửa hàng ở đầu kia, theo mã phiếu chuyển. */
  private Map<UUID, String> otherStores(UUID storeId, List<StockEntry> shown) {
    var moved =
        shown.stream()
            .filter(e -> MOVED.contains(e.kind()))
            .map(StockEntry::sourceId)
            .distinct()
            .toList();
    if (moved.isEmpty()) {
      return Map.of();
    }
    var storeNames = stores.names();
    return transfers.findAllById(moved).stream()
        .collect(
            Collectors.toMap(
                StockTransfer::id,
                t ->
                    storeNames.getOrDefault(
                        t.fromStoreId().equals(storeId) ? t.toStoreId() : t.fromStoreId(), "")));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockReportRow> report(CurrentUser user, UUID storeId, Period period) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_VIEW);
    stores.requireAccess(user, storeId);
    var byItem = new HashMap<UUID, Map<Kind, KindTotal>>();
    for (var t : entries.totals(storeId, period.from(), period.to())) {
      byItem.computeIfAbsent(t.stockItemId(), id -> new EnumMap<>(Kind.class)).put(t.kind(), t);
    }
    return items.findAllById(byItem.keySet()).stream()
        .sorted((a, b) -> a.name().compareToIgnoreCase(b.name()))
        .map(i -> {
          var totals = Objects.requireNonNull(byItem.get(i.id()));
          return new StockReportRow(
              i.id(),
              i.name(),
              i.unit(),
              quantity(totals, Kind.RECEIVED) + quantity(totals, Kind.RETURNED),
              -quantity(totals, Kind.SOLD)
                  - quantity(totals, Kind.SALE_CANCELLED)
                  - quantity(totals, Kind.SALE_RETURNED),
              -quantity(totals, Kind.WRITTEN_OFF),
              -quantity(totals, Kind.USED),
              quantity(totals, Kind.COUNTED) + quantity(totals, Kind.TRANSFER_GAP),
              quantity(totals, Kind.TRANSFERRED_IN) + quantity(totals, Kind.TRANSFERRED_OUT),
              lostCost(totals),
              i.photoId());
        })
        .toList();
  }

  private static long quantity(Map<Kind, KindTotal> totals, Kind kind) {
    var total = totals.get(kind);
    return total == null ? 0 : total.quantity();
  }

  private static @Nullable Long lostCost(Map<Kind, KindTotal> totals) {
    var known =
        Stream.of(Kind.WRITTEN_OFF, Kind.COUNTED, Kind.TRANSFER_GAP)
            .flatMap(k -> Stream.ofNullable(totals.get(k)))
            .filter(t -> t.quantity() < 0)
            .flatMap(t -> Stream.ofNullable(t.cost()))
            .toList();
    return known.isEmpty()
        ? null
        : MarginService.toVnd(-known.stream().mapToLong(Long::longValue).sum(), 1);
  }

  /**
   * @param keepsTracking người gọi không nói gì về hạn dùng, nên giữ như đang có
   */
  @Transactional
  public StockItem.StockItemView saveItem(
      CurrentUser user, StockItem.StockItemView sent, boolean keepsTracking) {
    requireRecipeEditor(user);
    var existing = items.findById(sent.id());
    var wanted =
        keepsTracking ? sent.tracking(existing.map(StockItem::tracksExpiry).orElse(false)) : sent;
    if (existing.isPresent()) {
      var before = existing.get().view();
      if (sameContent(before, wanted)) {
        return before;
      }
      requireVersion(before.version(), wanted.version());
      if (!before.unit().equals(wanted.unit())) {
        throw BusinessException.conflict(
            "UNIT_LOCKED", "Không đổi được đơn vị. Hãy ngừng dùng mục này và tạo mục mới");
      }
    }
    if (wanted.active()
        && items.existsByNameIgnoreCaseAndActiveTrueAndIdNot(wanted.name(), wanted.id())) {
      throw BusinessException.conflict("NAME_TAKEN", "Đã có nguyên liệu tên " + wanted.name());
    }
    var item = existing.orElseGet(() -> new StockItem(wanted));
    item.apply(wanted);
    items.saveAndFlush(item);
    var after = item.view();
    audit.record(
        user.userId(),
        existing.isPresent() ? "STOCK_ITEM_CHANGED" : "STOCK_ITEM_CREATED",
        Map.of("id", wanted.id(), "to", after));
    return after;
  }

  private static boolean sameContent(StockItem.StockItemView a, StockItem.StockItemView b) {
    return a.name().equals(b.name())
        && a.unit().equals(b.unit())
        && a.lowAt() == b.lowAt()
        && a.active() == b.active()
        && a.tracksExpiry() == b.tracksExpiry()
        && Objects.equals(a.photoId(), b.photoId());
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<Recipe.RecipeView> recipes(CurrentUser user) {
    requireRecipeEditor(user);
    return recipes.findAll(Sort.by("id")).stream().map(Recipe::view).toList();
  }

  /** {@code otherCost} trống là giữ số đang có. */
  @Transactional
  public Recipe.RecipeView saveRecipe(
      CurrentUser user,
      UUID id,
      Recipe.Target target,
      List<Recipe.Ingredient> lines,
      @Nullable Long otherCost,
      @Nullable Integer version) {
    requireRecipeEditor(user);
    var ids = lines.stream().map(Recipe.Ingredient::stockItemId).toList();
    var existing = recipes.findById(id);
    var before = existing.map(Recipe::view);
    long other =
        otherCost == null ? before.map(Recipe.RecipeView::otherCost).orElse(0L) : otherCost;
    if (before.isPresent()) {
      var now = before.get();
      if (now.target() == target && now.lines().equals(lines) && now.otherCost() == other) {
        return now;
      }
      requireVersion(now.version(), version);
    }
    boolean onMenu =
        switch (target) {
          case ITEM -> menu.hasItem(id);
          case OPTION -> menu.hasOption(id);
        };
    if (!onMenu || items.countByIdIn(ids) != ids.size()) {
      throw BusinessException.notFound();
    }
    var recipe = existing.orElseGet(() -> new Recipe(id, target, lines, other));
    if (existing.isPresent()) {
      recipe.change(lines, other);
    }
    recipes.saveAndFlush(recipe);
    audit.record(
        user.userId(),
        "RECIPE_CHANGED",
        Map.of(
            "id", id,
            "from", before.map(Recipe.RecipeView::lines).orElse(List.of()),
            "to", lines,
            "otherCostFrom", before.map(Recipe.RecipeView::otherCost).orElse(0L),
            "otherCostTo", other));
    return recipe.view();
  }

  private static void requireVersion(@Nullable Integer current, @Nullable Integer wanted) {
    if (!Objects.equals(current, wanted)) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa sửa mục này, hãy tải lại");
    }
  }

  /** Định lượng dùng chung mọi cửa hàng, như thực đơn. */
  private void requireRecipeEditor(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.RECIPE);
    if (!stores.canAccessAll(user)) {
      throw new AccessDeniedException("Cần phụ trách mọi cửa hàng");
    }
  }
}
