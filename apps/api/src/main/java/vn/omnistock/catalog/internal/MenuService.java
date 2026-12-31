package vn.omnistock.catalog.internal;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.GoodsSaved;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.catalog.Shortages;
import vn.omnistock.catalog.internal.StoreChannelPrice.StoreChannelPriceView;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.TenantContext;

/** Quy tắc và quyền: docs/specs/CAT-2. */
@Service
@RequiredArgsConstructor
class MenuService implements MenuQuotes, MenuDirectory {
  /** {@code before} null nghĩa là vừa tạo mới. */
  record Saved<V>(@Nullable V before, V value) {
    boolean created() {
      return before == null;
    }
  }

  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final int MAX_SCHEDULES = 50;
  private static final Sort BY_POSITION = Sort.by("position", "name", "id");

  private final CategoryRepository categories;
  private final OptionGroupRepository groups;
  private final OptionRepository options;
  private final ProductRepository products;
  private final ItemRepository items;
  private final StoreItemRepository storeItems;
  private final StoreOptionRepository storeOptions;
  private final ChannelPriceRepository channelPrices;
  private final StoreChannelPriceRepository storeChannelPrices;
  private final PriceScheduleRepository schedules;
  private final PriceChangeRepository priceChanges;
  private final StoreDirectory stores;
  private final GoodsRules rules;
  private final Shortages shortages;
  private final SetupProgress progress;
  private final MenuEdits edits;
  private final PriceGroupRepository priceGroups;
  private final BuffetPlanRepository plans;
  private final BuffetTicketRepository tickets;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  // Đọc nhiều câu lệnh nên cần cùng một ảnh chụp, tránh ghép giá mới với món cũ.
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Menu menu(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    return withoutTickets(loadMenu());
  }

  /** Vé có màn sửa riêng, và không vào combo, voucher hay định lượng (docs/specs/DIN-9). */
  private Menu withoutTickets(Menu all) {
    var shelves = plans.findAll().stream().map(BuffetPlan::id).collect(Collectors.toSet());
    return new Menu(
        all.categories().stream().filter(c -> !shelves.contains(c.id())).toList(),
        all.optionGroups(),
        all.items().stream().filter(i -> !shelves.contains(i.categoryId())).toList(),
        all.products());
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StoreMenu storeMenu(CurrentUser user, UUID storeId) {
    stores.requireAccess(user, storeId);
    return loadStoreMenu(storeId);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Quote> quote(
      UUID storeId,
      SalesChannel channel,
      List<Choice> choices,
      @Nullable UUID priceGroupId,
      @Nullable Buffet buffet) {
    var group =
        priceGroupId == null
            ? null
            : priceGroups.findByIdAndActiveTrue(priceGroupId).map(PriceGroup::view).orElse(null);
    return Quoting.quote(loadStoreMenu(storeId), channel, choices, false, group, buffet);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Quote> quoteForGuests(
      UUID storeId, SalesChannel channel, List<Choice> choices, @Nullable Buffet buffet) {
    return Quoting.quote(loadStoreMenu(storeId), channel, choices, true, null, buffet);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Tickets tickets(UUID storeId, UUID planId, List<UUID> itemIds) {
    return Quoting.tickets(loadStoreMenu(storeId), planId, itemIds);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, String> planNames(Set<UUID> planIds) {
    return plans.findAllById(planIds).stream()
        .collect(Collectors.toMap(BuffetPlan::id, BuffetPlan::name));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, List<Part>> combos() {
    return items.findParts().stream()
        .collect(
            Collectors.groupingBy(
                ItemRepository.PartOf::comboId,
                Collectors.mapping(p -> new Part(p.itemId(), p.quantity()), Collectors.toList())));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public GuestMenu forGuests(UUID storeId, SalesChannel channel) {
    return loadStoreMenu(storeId).forGuests(TenantContext.current().orElseThrow(), channel);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean hasItem(UUID itemId) {
    return items.existsById(itemId);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean hasItems(Set<UUID> itemIds) {
    return items.countByIdIn(itemIds) == itemIds.size();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean hasCategories(Set<UUID> categoryIds) {
    return categories.countByIdIn(categoryIds) == categoryIds.size();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<UUID> itemsIn(Set<UUID> categoryIds) {
    return items.findIdsIn(categoryIds);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, UUID> categoriesOf(Set<UUID> itemIds) {
    return items.findPlaces(itemIds).stream()
        .collect(Collectors.toMap(ItemRepository.Placed::id, ItemRepository.Placed::categoryId));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, String> names(Set<UUID> itemIds, Set<UUID> categoryIds) {
    var names = new HashMap<UUID, String>();
    if (!itemIds.isEmpty()) {
      items.findPlaces(itemIds).forEach(i -> names.put(i.id(), i.name()));
    }
    if (!categoryIds.isEmpty()) {
      categories.findNames(categoryIds).forEach(c -> names.put(c.id(), c.name()));
    }
    return names;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean hasOption(UUID optionId) {
    return options.existsById(optionId);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Barcode> barcodes() {
    return items.findCodes().stream().map(c -> new Barcode(c.code(), c.itemId())).toList();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Pack> packs() {
    return items.findPacks();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<UUID> itemWithBarcode(String code) {
    return items.findAllByBarcodes(List.of(code)).stream().map(Item::id).findFirst();
  }

  StoreMenu loadStoreMenu(UUID storeId) {
    var now = LocalDateTime.now(VIETNAM);
    var running =
        new RunningSchedules(
            schedules.findAllByActiveTrueAndTableTimeFalseOrderByCreatedAtDescIdDesc().stream()
                .map(PriceSchedule::view)
                .toList(),
            storeId,
            now);
    var shared = channelPrices.findAll(Sort.by("id.itemId", "id.channel"));
    var own = storeChannelPrices.findAllByIdStoreId(storeId);
    return StoreMenu.of(
        loadMenu(),
        storeItems.findAllByIdStoreId(storeId),
        channelPricesAt(shared, own),
        notSoldAt(shared, own),
        storeOptions.findAllByIdStoreId(storeId),
        shortages.at(storeId),
        running,
        plans.findAllByActiveTrueOrderByNameAscIdAsc(),
        tickets.findAll(),
        now);
  }

  /** Giá của kênh ở cửa hàng này, không có thì giá của kênh dùng chung. */
  private static Map<UUID, Map<SalesChannel, Long>> channelPricesAt(
      List<ChannelPrice> shared, List<StoreChannelPrice> own) {
    var byItem = new HashMap<UUID, Map<SalesChannel, Long>>();
    for (var row : channelPriceRows(shared, own)) {
      var price = row.price() != null ? row.price() : row.sharedPrice();
      if (price != null) {
        byItem
            .computeIfAbsent(row.itemId(), _ -> new EnumMap<>(SalesChannel.class))
            .put(row.channel(), price);
      }
    }
    return byItem;
  }

  /** Kênh không bán món đó ở cửa hàng này: mức của cửa hàng, không có thì mức chung. */
  private static Map<UUID, Set<SalesChannel>> notSoldAt(
      List<ChannelPrice> shared, List<StoreChannelPrice> own) {
    var byItem = new HashMap<UUID, Set<SalesChannel>>();
    for (var p : shared) {
      if (!p.listed()) {
        byItem
            .computeIfAbsent(p.itemId(), _ -> EnumSet.noneOf(SalesChannel.class))
            .add(p.channel());
      }
    }
    for (var p : own) {
      var listed = p.listed();
      if (listed != null) {
        var off = byItem.computeIfAbsent(p.id().itemId(), _ -> EnumSet.noneOf(SalesChannel.class));
        if (listed) {
          off.remove(p.id().channel());
        } else {
          off.add(p.id().channel());
        }
      }
    }
    return byItem;
  }

  private static List<StoreChannelPriceView> channelPriceRows(
      List<ChannelPrice> shared, List<StoreChannelPrice> own) {
    var rows = new LinkedHashMap<ChannelPrice.Key, StoreChannelPriceView>();
    for (var p : shared) {
      rows.put(p.id(), new StoreChannelPriceView(p.itemId(), p.channel(), null, p.price()));
    }
    for (var p : own) {
      var id = p.id();
      rows.compute(
          new ChannelPrice.Key(id.itemId(), id.channel()),
          (_, usual) ->
              new StoreChannelPriceView(
                  id.itemId(),
                  id.channel(),
                  p.price(),
                  usual == null ? null : usual.sharedPrice()));
    }
    return rows.values().stream()
        .filter(r -> r.price() != null || r.sharedPrice() != null)
        .toList();
  }

  @Transactional
  public Saved<Menu.CategoryView> saveCategory(
      CurrentUser user, UUID id, Menu.CategoryView request) {
    rules.requireSharedMenuEditor(user);
    rules.requireOutsideTickets(id);
    return storeCategory(user, id, request);
  }

  /** Như trên, kể cả nhóm chứa vé buffet. */
  Saved<Menu.CategoryView> storeCategory(CurrentUser user, UUID id, Menu.CategoryView request) {
    return edits.save(user, "MENU_CATEGORY", categories, Category::new, id, request);
  }

  @Transactional
  public Saved<Menu.OptionGroupView> saveOptionGroup(
      CurrentUser user, UUID id, Menu.OptionGroupView request) {
    var saved = edits.save(user, "OPTION_GROUP", groups, OptionGroup::new, id, request);
    if (!prices(saved.value()).equals(prices(saved.before()))) {
      rules.requirePriceSetter(user);
    }
    return saved;
  }

  /** Tùy chọn không thêm tiền thì quản lý thêm bớt tự do. */
  private static Map<UUID, Long> prices(Menu.@Nullable OptionGroupView group) {
    return group == null
        ? Map.of()
        : group.options().stream()
            .filter(o -> o.price() != 0)
            .collect(Collectors.toMap(Menu.OptionView::id, Menu.OptionView::price));
  }

  @Transactional
  public Saved<Menu.ItemView> saveItem(CurrentUser user, UUID id, Menu.ItemView request) {
    rules.requireSharedMenuEditor(user);
    rules.requireOutsideTickets(id, request.categoryId());
    return storeItem(user, id, request);
  }

  /** Như trên, kể cả vé buffet. Nơi gọi đang ở trong transaction. */
  Saved<Menu.ItemView> storeItem(CurrentUser user, UUID id, Menu.ItemView request) {
    if (request.goods() != null || request.combo()) {
      rules.takeTurn();
    }
    requireGoodsFitting(id, items.findById(id).map(Item::view).orElse(null), request);
    requireComboFitting(id, request);
    progress.reached(SetupProgress.Step.MENU_ADDED);
    var saved = edits.save(user, "MENU_ITEM", items, Item::new, id, request);
    var price = saved.value().price();
    var before = saved.before();
    if (before == null || !price.equals(before.price())) {
      rules.requirePriceSetter(user);
      priceChanges.save(new PriceChange(id, null, price, user.userId()));
    }
    if (!tiers(saved.value()).equals(tiers(before))) {
      rules.requirePriceSetter(user);
    }
    var goods = saved.value().goods();
    if (goods != null && !goods.serves() && !saved.value().equals(before)) {
      publisher.publishEvent(new GoodsSaved(List.of(items.findById(id).orElseThrow().forStock())));
    }
    return saved;
  }

  private static List<Menu.QuantityPrice> tiers(Menu.@Nullable ItemView item) {
    var goods = item == null ? null : item.goods();
    return goods == null || goods.tiers() == null ? List.of() : goods.tiers();
  }

  private void requireGoodsFitting(UUID id, Menu.@Nullable ItemView before, Menu.ItemView request) {
    if (before != null && before.productId() != null) {
      throw BusinessException.conflict("PART_OF_PRODUCT", "Biến thể thì sửa ở sản phẩm của nó");
    }
    var goods = request.goods();
    var old = before == null ? null : before.goods();
    if (old != null) {
      if (goods == null) {
        throw BusinessException.conflict(
            "GOODS_LOCKED", "Hàng hóa đang theo dõi tồn, không đổi thành món được");
      }
      if (old.serves() != goods.serves()) {
        throw BusinessException.conflict(
            "KIND_LOCKED", "Không đổi được giữa hàng hóa và dịch vụ. Hãy ngừng bán và tạo mới");
      }
      if (!old.unit().equals(goods.unit().strip())) {
        throw GoodsRules.unitLocked();
      }
      if (before != null && before.measure() != request.measure()) {
        throw BusinessException.conflict(
            "KIND_LOCKED", "Không đổi được cách bán theo cân. Hãy ngừng bán và tạo mới");
      }
      if (!Objects.equals(old.pack(), goods.pack())) {
        throw BusinessException.conflict("PACK_LOCKED", "Không đổi được số quy đổi của thùng");
      }
    }
    if (goods != null) {
      rules.requireFreeBarcodes(goods.barcodes(), List.of(id));
      if (old == null && goods.pack() != null) {
        rules.requirePackable(id, goods.pack());
      }
    }
  }

  private void requireComboFitting(UUID id, Menu.ItemView request) {
    var goods = request.goods();
    if (goods != null && goods.pack() != null) {
      rules.requireNotInCombo(id, "đổi thành thùng");
    }
    if (request.measure() != null) {
      rules.requireNotInCombo(id, "bán theo cân");
    }
    var parts = request.parts();
    if (parts != null && !parts.isEmpty()) {
      rules.requireComboParts(id, parts);
    }
  }

  @Transactional(readOnly = true)
  public List<PriceChange.Entry> priceHistory(CurrentUser user, UUID itemId) {
    rules.requireSharedMenuEditor(user);
    var history = priceChanges.findTop100ByItemIdOrderByIdDesc(itemId);
    if (history.isEmpty()) {
      throw BusinessException.notFound(); // món nào cũng có ít nhất một dòng giá
    }
    return history.stream().map(PriceChange::view).toList();
  }

  @Transactional
  public void setStorePrice(CurrentUser user, UUID storeId, UUID itemId, @Nullable Long price) {
    rules.requireStoreMenuEditor(user);
    stores.requireAccess(user, storeId);
    var item = items.findById(itemId).orElseThrow(BusinessException::notFound);
    var storeItem = storeItem(storeId, itemId);
    var old = storeItem.price();
    if (Objects.equals(old, price)) {
      return;
    }
    rules.requirePriceSetter(user);
    storeItem.changePrice(price);
    storeItems.save(storeItem);
    priceChanges.save(new PriceChange(itemId, storeId, price, user.userId()));
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("itemId", itemId);
    payload.put("name", item.name());
    payload.put("storeId", storeId);
    payload.put("from", old);
    payload.put("to", price);
    audit.record(user.userId(), "STORE_PRICE_CHANGED", payload);
  }

  @Transactional(readOnly = true)
  public List<ChannelPrice.View> channelPrices(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    return channelPrices.findAll(Sort.by("id.itemId", "id.channel")).stream()
        .flatMap(p ->
            p.price() == null
                ? Stream.empty()
                : Stream.of(new ChannelPrice.View(p.itemId(), p.channel(), p.price())))
        .toList();
  }

  /** {@code price} null: bỏ giá riêng của kênh, về giá cửa hàng. Quy tắc: docs/specs/CHN-0. */
  @Transactional
  public void setChannelPrice(
      CurrentUser user, UUID itemId, SalesChannel channel, @Nullable Long price) {
    rules.requireSharedMenuEditor(user);
    var item = itemOnChannel(itemId, channel);
    var key = new ChannelPrice.Key(itemId, channel);
    var own = channelPrices.findById(key).orElseGet(() -> new ChannelPrice(key));
    var old = own.price();
    if (Objects.equals(old, price)) {
      return;
    }
    rules.requirePriceSetter(user);
    own.change(price);
    channelPrices.save(own);
    recordChannelPrice(user, item, null, channel, old, price);
  }

  @Transactional(readOnly = true)
  public List<StoreChannelPriceView> storeChannelPrices(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    stores.requireAccess(user, storeId);
    return channelPriceRows(
        channelPrices.findAll(Sort.by("id.itemId", "id.channel")),
        storeChannelPrices.findAllByIdStoreId(storeId));
  }

  /** {@code price} null: bỏ giá riêng của cửa hàng này, về giá kênh chung. */
  @Transactional
  public void setStoreChannelPrice(
      CurrentUser user, UUID storeId, UUID itemId, SalesChannel channel, @Nullable Long price) {
    rules.requireStoreMenuEditor(user);
    stores.requireAccess(user, storeId);
    var item = itemOnChannel(itemId, channel);
    var key = new StoreChannelPrice.Key(storeId, itemId, channel);
    var own = storeChannelPrices.findById(key).orElseGet(() -> new StoreChannelPrice(key));
    var old = own.price();
    if (Objects.equals(old, price)) {
      return;
    }
    rules.requirePriceSetter(user);
    own.change(price);
    storeChannelPrices.save(own);
    recordChannelPrice(user, item, storeId, channel, old, price);
  }

  private Item itemOnChannel(UUID itemId, SalesChannel channel) {
    if (channel.atShop()) {
      throw BusinessException.invalid("NOT_A_CHANNEL", "Giá tại quán thì sửa ở món");
    }
    return items.findById(itemId).orElseThrow(BusinessException::notFound);
  }

  private void recordChannelPrice(
      CurrentUser user,
      Item item,
      @Nullable UUID storeId,
      SalesChannel channel,
      @Nullable Long old,
      @Nullable Long price) {
    priceChanges.save(PriceChange.onChannel(item.id(), storeId, channel, price, user.userId()));
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("itemId", item.id());
    payload.put("name", item.name());
    if (storeId != null) {
      payload.put("storeId", storeId);
    }
    payload.put("channel", channel);
    payload.put("from", old);
    payload.put("to", price);
    audit.record(user.userId(), "CHANNEL_PRICE_CHANGED", payload);
  }

  /** {@code state} tính ở máy chủ, vì giờ trên máy người xem có thể sai. */
  record ListedSchedule(PriceScheduleView schedule, PriceScheduleView.State state) {}

  @Transactional(readOnly = true)
  public List<ListedSchedule> priceSchedules(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    var now = LocalDateTime.now(VIETNAM);
    return schedules
        .findAll(Sort.by(Sort.Order.desc("active"), Sort.Order.desc("createdAt")))
        .stream()
        .map(PriceSchedule::view)
        .map(s -> new ListedSchedule(s, s.stateAt(now)))
        .toList();
  }

  /** Bật, sửa hay tắt lịch đều là đổi giá bán. Quy tắc: docs/specs/CAT-8. */
  @Transactional
  public Saved<PriceScheduleView> savePriceSchedule(
      CurrentUser user, UUID id, PriceScheduleView request) {
    rules.requireSharedMenuEditor(user);
    var storeId = request.storeId();
    if (storeId != null) {
      stores.requireAccess(user, storeId);
    }
    var wanted = Set.copyOf(request.categoryIds());
    if (categories.findAllById(wanted).size() < wanted.size()) {
      throw BusinessException.notFound();
    }
    var saved = edits.save(user, "PRICE_SCHEDULE", schedules, PriceSchedule::new, id, request);
    if (!saved.value().equals(saved.before())) {
      rules.requirePriceSetter(user);
      if (saved.value().active() && schedules.countByActiveTrueAndIdNot(id) >= MAX_SCHEDULES) {
        throw BusinessException.conflict(
            "TOO_MANY_SCHEDULES", "Đang bật quá nhiều lịch, hãy tắt bớt lịch cũ");
      }
    }
    return saved;
  }

  @Transactional
  public void setItemSoldOut(CurrentUser user, UUID storeId, UUID itemId, boolean soldOut) {
    requireStockReporter(user, storeId);
    var item = items.findById(itemId).orElseThrow(BusinessException::notFound);
    var storeItem = storeItem(storeId, itemId);
    if (storeItem.soldOut() != soldOut) {
      storeItem.markSoldOut(soldOut);
      storeItems.save(storeItem);
      recordSoldOut(user, "ITEM", storeId, itemId, item.name(), soldOut);
    }
  }

  @Transactional
  public void setOptionSoldOut(CurrentUser user, UUID storeId, UUID optionId, boolean soldOut) {
    requireStockReporter(user, storeId);
    var option = options.findById(optionId).orElseThrow(BusinessException::notFound);
    var key = new StoreOption.Key(storeId, optionId);
    var storeOption = storeOptions.findById(key).orElseGet(() -> new StoreOption(key));
    if (storeOption.soldOut() != soldOut) {
      storeOption.markSoldOut(soldOut);
      storeOptions.save(storeOption);
      recordSoldOut(user, "OPTION", storeId, optionId, option.name(), soldOut);
    }
  }

  /** Tắt hẳn ở một cửa hàng là việc của người sửa thực đơn, không phải người báo hết. */
  @Transactional
  public void withholdOption(CurrentUser user, UUID storeId, UUID optionId, boolean withheld) {
    rules.requireStoreMenuEditor(user);
    stores.requireAccess(user, storeId);
    var option = options.findById(optionId).orElseThrow(BusinessException::notFound);
    var key = new StoreOption.Key(storeId, optionId);
    var storeOption = storeOptions.findById(key).orElseGet(() -> new StoreOption(key));
    if (storeOption.withheld() != withheld) {
      storeOption.withhold(withheld);
      storeOptions.save(storeOption);
      audit.record(
          user.userId(),
          withheld ? "OPTION_WITHHELD" : "OPTION_OFFERED",
          Map.of("id", optionId, "name", option.name(), "storeId", storeId));
    }
  }

  private Menu loadMenu() {
    var all = items.findAll(BY_POSITION);
    var variants =
        all.stream()
            .filter(i -> i.productId() != null)
            .collect(Collectors.groupingBy(i -> Objects.requireNonNull(i.productId())));
    return new Menu(
        categories.findAll(BY_POSITION).stream().map(Category::view).toList(),
        groups.findAll(Sort.by("name", "id")).stream().map(OptionGroup::view).toList(),
        all.stream().map(Item::view).toList(),
        products.findAll(BY_POSITION).stream()
            .map(p -> ProductService.view(p, variants.getOrDefault(p.id(), List.of())))
            .toList());
  }

  private StoreItem storeItem(UUID storeId, UUID itemId) {
    var key = new StoreItem.Key(storeId, itemId);
    return storeItems.findById(key).orElseGet(() -> new StoreItem(key));
  }

  private void recordSoldOut(
      CurrentUser user, String kind, UUID storeId, UUID id, String name, boolean soldOut) {
    audit.record(
        user.userId(),
        soldOut ? "SOLD_OUT" : "BACK_IN_STOCK",
        Map.of("kind", kind, "id", id, "name", name, "storeId", storeId));
  }

  private void requireStockReporter(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER, Role.KITCHEN);
    user.requireRight(Right.SOLD_OUT);
    stores.requireAccess(user, storeId);
  }
}
