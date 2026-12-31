package vn.omnistock.catalog.internal;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.MenuQuotes.QuotedPart;
import vn.omnistock.catalog.SalesChannel;

/** Thực đơn để bán tại một cửa hàng: giá đang áp dụng, bỏ món ngừng bán, đánh dấu món hết. */
record StoreMenu(
    List<Category> categories,
    List<OptionGroup> optionGroups,
    List<Product> products,
    List<BuffetOffer> buffets) {
  /**
   * Loại vé đang bán; {@code ticketIds} là các món vé, giá đọc ở món (docs/specs/DIN-9). {@code
   * minutes} trống là không giới hạn giờ.
   */
  record BuffetOffer(
      UUID id,
      String name,
      @Nullable Integer minutes,
      int lastOrderMinutes,
      List<UUID> categoryIds,
      List<UUID> ticketIds) {}

  /**
   * {@code serving}: đang trong giờ bán. Chỉ chặn khách tự gọi, nhân viên vẫn bán được. {@code
   * ticketOnly}: chỉ gọi được ở bàn có vé kèm nhóm này. {@code tickets}: nhóm chứa vé, không gọi
   * như món được.
   */
  record Category(
      UUID id,
      String name,
      Menu.@Nullable Hours hours,
      boolean serving,
      boolean ticketOnly,
      boolean tickets,
      List<Item> items) {}

  /**
   * {@code price} là giá phải bán tại quán lúc này; {@code usualPrice} là giá khi không có lịch nào
   * chạy, {@code schedule} là tên lịch đang đổi giá (docs/specs/CAT-8). {@code soldOutByOptions}:
   * hết vì một nhóm bắt buộc không còn đủ tùy chọn. {@code soldOutPart}: hết vì món này trong combo
   * đã hết. Cả hai trường hợp, bấm "còn hàng" ở món không có tác dụng. {@code shortOfStock}: sổ kho
   * không đủ cho một phần, chỉ chặn khách tự gọi (docs/specs/INV-9). {@code service}: không có gì
   * để trả về kho (docs/specs/CAT-9). {@code notSoldOn}: các kênh không bán món này ở cửa hàng này
   * (docs/specs/CHN-0). {@code lacksOptionsOn}: các kênh không bán đủ tùy chọn cho một nhóm bắt
   * buộc, nên món cũng không bán được ở đó. {@code measure}: giá là cho một kg, mét, lít
   * (docs/specs/CAT-12).
   */
  record Item(
      UUID id,
      String name,
      @Nullable String description,
      long price,
      long usualPrice,
      @Nullable String schedule,
      long sharedPrice,
      boolean hasStorePrice,
      List<PriceOn> channelPrices,
      List<SalesChannel> notSoldOn,
      List<SalesChannel> lacksOptionsOn,
      boolean soldOut,
      boolean soldOutByOptions,
      @Nullable String soldOutPart,
      boolean shortOfStock,
      boolean needsKitchen,
      boolean service,
      List<UUID> optionGroupIds,
      @Nullable UUID photoId,
      Menu.@Nullable Goods goods,
      @Nullable UUID productId,
      List<QuotedPart> parts,
      @Nullable String station,
      @Nullable Measure measure) {
    /** Không bán tại quán thì khách quét QR cũng không gọi được. */
    boolean soldOn(SalesChannel channel) {
      return sold(channel, notSoldOn) && !lacksOptionsOn.contains(channel);
    }

    PriceOn on(SalesChannel channel) {
      return channelPrices.stream()
          .filter(p -> p.channel() == channel)
          .findFirst()
          .orElseGet(() -> new PriceOn(channel, price, schedule));
    }
  }

  /** Chỉ các kênh bán khác giá tại quán. {@code schedule}: lịch đang đổi giá ở kênh đó. */
  record PriceOn(SalesChannel channel, long price, @Nullable String schedule) {}

  /** Để gom các biến thể thành một ô. {@code variants} theo thứ tự chủ quán đặt. */
  record Product(
      UUID id, String name, @Nullable UUID photoId, List<String> axes, List<Variant> variants) {}

  record Variant(UUID itemId, List<String> values) {}

  record OptionGroup(UUID id, String name, int minSelect, int maxSelect, List<Option> options) {
    OptionGroup on(SalesChannel channel) {
      return new OptionGroup(
          id, name, minSelect, maxSelect, options.stream().filter(o -> o.soldOn(channel)).toList());
    }
  }

  /** {@code withheld}: cửa hàng này không bán, nên {@code notSoldOn} là mọi kênh. */
  record Option(
      UUID id,
      String name,
      long price,
      List<SalesChannel> notSoldOn,
      boolean withheld,
      boolean soldOut,
      boolean shortOfStock) {
    boolean guestsMayPick() {
      return !soldOut && !shortOfStock;
    }

    boolean soldOn(SalesChannel channel) {
      return sold(channel, notSoldOn);
    }
  }

  private static boolean sold(SalesChannel channel, List<SalesChannel> notSoldOn) {
    return !notSoldOn.contains(channel)
        && (channel != SalesChannel.QR || !notSoldOn.contains(SalesChannel.DIRECT));
  }

  private static Set<UUID> optionsThat(List<StoreOption> all, Predicate<StoreOption> state) {
    return all.stream().filter(state).map(StoreOption::optionId).collect(Collectors.toSet());
  }

  static StoreMenu of(
      Menu menu,
      List<StoreItem> storeItems,
      Map<UUID, Map<SalesChannel, Long>> channelPrices,
      Map<UUID, Set<SalesChannel>> notSoldOn,
      List<StoreOption> storeOptions,
      Set<UUID> shortages,
      RunningSchedules schedules,
      List<BuffetPlan> plans,
      List<BuffetTicket> tickets,
      LocalDateTime now) {
    var overrides =
        storeItems.stream().collect(Collectors.toMap(StoreItem::itemId, Function.identity()));
    var soldOutOptions = optionsThat(storeOptions, StoreOption::soldOut);
    var withheld = optionsThat(storeOptions, StoreOption::withheld);
    var groups =
        menu.optionGroups().stream()
            .map(g ->
                new OptionGroup(
                    g.id(),
                    g.name(),
                    g.minSelect(),
                    g.maxSelect(),
                    g.options().stream()
                        .map(o ->
                            new Option(
                                o.id(),
                                o.name(),
                                o.price(),
                                withheld.contains(o.id())
                                    ? List.of(SalesChannel.values())
                                    : o.notSoldOn(),
                                withheld.contains(o.id()),
                                soldOutOptions.contains(o.id()),
                                shortages.contains(o.id())))
                        .toList()))
            .toList();
    // Khách không thể chọn đủ một nhóm bắt buộc thì món đó coi như hết.
    var unavailable = groupsLacking(groups, o -> !o.soldOut());
    var shortOfStock = new HashSet<>(shortages);
    shortOfStock.addAll(groupsLacking(groups, Option::guestsMayPick));

    var lacking = new EnumMap<SalesChannel, Set<UUID>>(SalesChannel.class);
    for (var channel : SalesChannel.values()) {
      lacking.put(channel, groupsLacking(groups, o -> o.soldOn(channel)));
    }

    var itemsByCategory = new HashMap<UUID, List<Item>>();
    var products =
        menu.products().stream().filter(Menu.ProductView::active).map(StoreMenu::product).toList();
    var productIds = products.stream().map(Product::id).collect(Collectors.toSet());
    var shelf =
        new Shelf(menu, overrides, channelPrices, schedules, unavailable, shortOfStock, productIds);
    menu.items().stream()
        .filter(shelf::sells)
        .collect(Collectors.groupingBy(Menu.ItemView::categoryId))
        .forEach((category, items) ->
            itemsByCategory.put(
                category, items.stream().map(i -> forSale(i, shelf, notSoldOn, lacking)).toList()));
    var ticketShelves = tickets.stream().map(BuffetTicket::planId).collect(Collectors.toSet());
    var categories =
        menu.categories().stream()
            .filter(c -> c.active() && itemsByCategory.containsKey(c.id()))
            .map(c ->
                new Category(
                    c.id(),
                    c.name(),
                    c.hours(),
                    c.hours() == null || c.hours().contains(now),
                    Boolean.TRUE.equals(c.ticketOnly()),
                    ticketShelves.contains(c.id()),
                    itemsByCategory.getOrDefault(c.id(), List.of())))
            .toList();
    var buffets =
        plans.stream()
            .map(p ->
                new BuffetOffer(
                    p.id(),
                    p.name(),
                    p.minutes(),
                    p.lastOrderMinutes(),
                    p.categoryIds(),
                    itemsByCategory.getOrDefault(p.id(), List.of()).stream()
                        .map(Item::id)
                        .toList()))
            .filter(b -> !b.ticketIds().isEmpty())
            .toList();
    return new StoreMenu(categories, groups, products, buffets);
  }

  private static Set<UUID> groupsLacking(List<OptionGroup> groups, Predicate<Option> usable) {
    return groups.stream()
        .filter(g -> g.options().stream().filter(usable).count() < g.minSelect())
        .map(OptionGroup::id)
        .collect(Collectors.toSet());
  }

  private static Product product(Menu.ProductView p) {
    return new Product(
        p.id(),
        p.name(),
        p.photoId(),
        p.axes(),
        p.variants().stream()
            .filter(Menu.VariantView::active)
            .map(v -> new Variant(v.id(), v.values()))
            .toList());
  }

  /** Tình trạng từng món ở cửa hàng này, để combo suy ra từ các món bên trong. */
  private static final class Shelf {
    private final Map<UUID, Menu.ItemView> items;
    private final Map<UUID, String> stations = new HashMap<>();
    private final Map<UUID, StoreItem> overrides;
    private final Map<UUID, Map<SalesChannel, Long>> channelPrices;
    private final RunningSchedules schedules;
    private final Set<UUID> unavailableGroups;

    /** Món thiếu hàng, và nhóm tùy chọn không còn đủ thứ để khách chọn. */
    private final Set<UUID> shortOfStock;

    private final Set<UUID> activeProducts;

    Shelf(
        Menu menu,
        Map<UUID, StoreItem> overrides,
        Map<UUID, Map<SalesChannel, Long>> channelPrices,
        RunningSchedules schedules,
        Set<UUID> unavailableGroups,
        Set<UUID> shortOfStock,
        Set<UUID> activeProducts) {
      items =
          menu.items().stream().collect(Collectors.toMap(Menu.ItemView::id, Function.identity()));
      for (var category : menu.categories()) {
        if (category.station() != null) {
          stations.put(category.id(), category.station());
        }
      }
      this.overrides = overrides;
      this.channelPrices = channelPrices;
      this.schedules = schedules;
      this.unavailableGroups = unavailableGroups;
      this.shortOfStock = shortOfStock;
      this.activeProducts = activeProducts;
    }

    boolean sells(Menu.ItemView item) {
      return item.active()
          && (item.productId() == null || activeProducts.contains(item.productId()));
    }

    /** Giá riêng của kênh đứng trên mọi lịch; kênh không có thì theo lịch áp cho bán ngoài quán. */
    List<PriceOn> channelPrices(Menu.ItemView item, long usual, RunningSchedules.Priced direct) {
      var own = channelPrices.getOrDefault(item.id(), Map.of());
      var remote = schedules.price(usual, item.categoryId(), true);
      var prices = new ArrayList<PriceOn>();
      for (var channel : SalesChannel.values()) {
        var price = own.get(channel);
        if (price != null) {
          prices.add(new PriceOn(channel, price, null));
        } else if (!channel.atShop() && !remote.equals(direct)) {
          prices.add(new PriceOn(channel, remote.price(), remote.schedule()));
        }
      }
      return prices;
    }

    boolean lacksOptions(Menu.ItemView item) {
      return item.optionGroupIds().stream().anyMatch(unavailableGroups::contains);
    }

    boolean shortOfStock(Menu.ItemView item) {
      return shortOfStock.contains(item.id())
          || item.optionGroupIds().stream().anyMatch(shortOfStock::contains);
    }

    boolean markedSoldOut(Menu.ItemView item) {
      var override = overrides.get(item.id());
      return override != null && override.soldOut();
    }

    /** Khóa ngoại bảo đảm món bên trong có thật. */
    List<QuotedPart> parts(Menu.ItemView item) {
      return Objects.requireNonNullElse(item.parts(), List.<Menu.Part>of()).stream()
          .map(p -> new QuotedPart(p.itemId(), item(p.itemId()).name(), p.quantity()))
          .toList();
    }

    /** Combo không có nơi làm riêng thì theo món bên trong, miễn là chúng cùng một nơi. */
    @Nullable String station(Menu.ItemView item, List<QuotedPart> parts) {
      var own = stations.get(item.categoryId());
      if (own != null || parts.isEmpty()) {
        return own;
      }
      var inside =
          parts.stream()
              .map(p -> item(p.itemId()))
              .filter(p -> p.goods() == null)
              .map(p -> Optional.ofNullable(stations.get(p.categoryId())))
              .distinct()
              .toList();
      return inside.size() == 1 ? inside.getFirst().orElse(null) : null;
    }

    Menu.ItemView item(UUID id) {
      return Objects.requireNonNull(items.get(id));
    }
  }

  private static Item forSale(
      Menu.ItemView item,
      Shelf shelf,
      Map<UUID, Set<SalesChannel>> notSoldOn,
      Map<SalesChannel, Set<UUID>> lacking) {
    var override = shelf.overrides.get(item.id());
    var storePrice = override == null ? null : override.price();
    boolean lacksOptions = shelf.lacksOptions(item);
    var parts = shelf.parts(item);
    var missing =
        parts.stream()
            .map(p -> shelf.item(p.itemId()))
            .filter(p -> !shelf.sells(p) || shelf.markedSoldOut(p) || shelf.lacksOptions(p))
            .map(Menu.ItemView::name)
            .findFirst()
            .orElse(null);
    long usual = storePrice != null ? storePrice : item.price();
    var direct = shelf.schedules.price(usual, item.categoryId(), false);
    return new Item(
        item.id(),
        item.name(),
        item.description(),
        direct.price(),
        usual,
        direct.schedule(),
        item.price(),
        storePrice != null,
        shelf.channelPrices(item, usual, direct),
        List.copyOf(notSoldOn.getOrDefault(item.id(), Set.of())),
        lacking.entrySet().stream()
            .filter(e -> item.optionGroupIds().stream().anyMatch(e.getValue()::contains))
            .map(Map.Entry::getKey)
            .toList(),
        lacksOptions || missing != null || shelf.markedSoldOut(item),
        lacksOptions,
        missing,
        shelf.shortOfStock(item)
            || parts.stream().anyMatch(p -> shelf.shortOfStock(shelf.item(p.itemId()))),
        parts.isEmpty()
            ? item.goods() == null
            : parts.stream().anyMatch(p -> shelf.item(p.itemId()).goods() == null),
        parts.isEmpty()
            ? serves(item)
            : parts.stream().allMatch(p -> serves(shelf.item(p.itemId()))),
        item.optionGroupIds(),
        item.photoId(),
        item.goods(),
        item.productId(),
        parts,
        shelf.station(item, parts),
        item.measure());
  }

  private static boolean serves(Menu.ItemView item) {
    return item.goods() != null && item.goods().serves();
  }

  /**
   * Bỏ món và tùy chọn không bán ở kênh, món phải cân, giá chung, dấu hiệu nội bộ và nhóm tùy chọn
   * không món nào dùng tới.
   */
  GuestMenu forGuests(UUID tenantId, SalesChannel channel) {
    var categories =
        this.categories.stream()
            .filter(c -> !c.tickets() && (channel == SalesChannel.QR || !c.ticketOnly()))
            .map(c ->
                new Category(
                    c.id(),
                    c.name(),
                    c.hours(),
                    c.serving(),
                    c.ticketOnly(),
                    false,
                    c.items().stream()
                        .filter(i -> i.measure() == null && i.soldOn(channel))
                        .toList()))
            .filter(c -> !c.items().isEmpty())
            .toList();
    var used =
        categories.stream()
            .flatMap(c -> c.items().stream())
            .flatMap(i -> i.optionGroupIds().stream())
            .collect(Collectors.toSet());
    var groups =
        optionGroups.stream().filter(g -> used.contains(g.id())).map(g -> g.on(channel)).toList();
    var unavailable = groupsLacking(groups, Option::guestsMayPick);
    return new GuestMenu(
        tenantId,
        categories.stream()
            .map(c ->
                new GuestMenu.GuestCategory(
                    c.id(),
                    c.name(),
                    c.hours() == null ? null : c.hours().label(),
                    c.serving(),
                    c.ticketOnly(),
                    c.items().stream().map(i -> forGuest(i, channel, unavailable)).toList()))
            .toList(),
        groups.stream().map(StoreMenu::forGuest).toList(),
        channel == SalesChannel.QR
            ? buffets.stream().map(b -> forGuest(b, channel)).toList()
            : List.of());
  }

  private GuestMenu.GuestBuffet forGuest(BuffetOffer buffet, SalesChannel channel) {
    return new GuestMenu.GuestBuffet(
        buffet.id(),
        buffet.name(),
        buffet.minutes(),
        ticketsOf(buffet)
            .map(i -> new GuestMenu.GuestTicket(i.name(), i.on(channel).price()))
            .toList());
  }

  Stream<Item> ticketsOf(BuffetOffer buffet) {
    return categories.stream()
        .filter(c -> c.id().equals(buffet.id()))
        .flatMap(c -> c.items().stream());
  }

  private static GuestMenu.GuestItem forGuest(
      Item item, SalesChannel channel, Set<UUID> unavailable) {
    var now = item.on(channel);
    return new GuestMenu.GuestItem(
        item.id(),
        item.name(),
        item.description(),
        now.price(),
        now.schedule() == null ? null : item.usualPrice(),
        now.schedule(),
        item.soldOut()
            || item.shortOfStock()
            || item.optionGroupIds().stream().anyMatch(unavailable::contains),
        item.optionGroupIds(),
        item.parts().stream().map(QuotedPart::label).toList(),
        !item.needsKitchen(),
        item.photoId());
  }

  private static GuestMenu.GuestOptionGroup forGuest(OptionGroup group) {
    return new GuestMenu.GuestOptionGroup(
        group.id(),
        group.name(),
        group.minSelect(),
        group.maxSelect(),
        group.options().stream()
            .map(o -> new GuestMenu.GuestOption(o.id(), o.name(), o.price(), !o.guestsMayPick()))
            .toList());
  }
}
