package vn.omnistock.catalog.internal;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MarketItems.Offer;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.MenuQuotes.Buffet;
import vn.omnistock.catalog.MenuQuotes.Choice;
import vn.omnistock.catalog.MenuQuotes.GroupPrice;
import vn.omnistock.catalog.MenuQuotes.InTicket;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.catalog.MenuQuotes.QuotedOption;
import vn.omnistock.catalog.MenuQuotes.Tickets;
import vn.omnistock.catalog.MenuQuotes.Weighed;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;

final class Quoting {
  private Quoting() {}

  static List<Quote> quote(
      StoreMenu menu,
      SalesChannel channel,
      List<Choice> choices,
      boolean guest,
      @Nullable PriceGroupView group,
      @Nullable Buffet buffet) {
    Map<UUID, StoreMenu.Item> items =
        menu.categories().stream()
            .flatMap(c -> c.items().stream())
            .collect(Collectors.toMap(StoreMenu.Item::id, Function.identity()));
    Map<UUID, StoreMenu.OptionGroup> groups =
        menu.optionGroups().stream()
            .collect(Collectors.toMap(StoreMenu.OptionGroup::id, Function.identity()));

    var placeOf = new HashMap<UUID, StoreMenu.Category>();
    menu.categories().forEach(c -> c.items().forEach(i -> placeOf.put(i.id(), c)));
    var closed = new HashMap<UUID, String>();
    if (guest) {
      for (var category : menu.categories()) {
        var hours = category.hours();
        if (hours != null && !category.serving()) {
          category.items().forEach(i -> closed.put(i.id(), hours.label()));
        }
      }
    }

    var bought = new HashMap<UUID, Integer>();
    for (var choice : choices) {
      var item = items.get(choice.itemId());
      if (item != null) {
        bought.merge(sharedWith(item), choice.quantity(), Integer::sum);
      }
    }

    var quotes = new ArrayList<Quote>();
    var problems = new TreeSet<String>();
    for (var choice : choices) {
      var item = items.get(choice.itemId());
      if (item == null) {
        problems.add("có món đã ngừng bán");
      } else if (outsideTicket(placeOf.get(item.id()), buffet) instanceof String why) {
        problems.add(item.name() + why);
      } else if (!item.soldOn(channel)) {
        problems.add(item.name() + notSold(channel, guest));
      } else if (item.soldOut() || (guest && item.shortOfStock())) {
        problems.add(item.name() + " đã hết");
      } else if (closed.containsKey(item.id())) {
        problems.add(item.name() + " chỉ bán " + closed.get(item.id()));
      } else if (guest && item.measure() != null) {
        problems.add(item.name() + " bán theo cân, hãy gọi nhân viên");
      } else if ((item.measure() == null) != (choice.measured() == null)) {
        problems.add(
            item.name() + (item.measure() == null ? " không bán theo cân" : " chưa có số cân"));
      } else {
        var goods = item.goods();
        var options = pick(item, groups, choice.optionIds(), channel, guest);
        var unlisted = unlisted(item, groups, choice.optionIds(), channel);
        if (!unlisted.isEmpty()) {
          problems.add(item.name() + ": " + String.join(", ", unlisted) + notSold(channel, guest));
        } else if (options == null) {
          problems.add(item.name() + " chọn tùy chọn chưa đúng hoặc tùy chọn đã hết");
        } else {
          long usual = unitPrice(item, channel, bought.getOrDefault(sharedWith(item), 1));
          boolean inTicket = covers(buffet, placeOf.get(item.id()));
          long rate = inTicket ? usual : Math.min(usual, groupPrice(item, channel, group));
          var weighed = weigh(item, choice, rate);
          long own = amount(rate, weighed);
          long saved = amount(usual, weighed) - own;
          long extras = options.stream().mapToLong(QuotedOption::price).sum();
          quotes.add(
              new Quote(
                  item.id(),
                  item.name(),
                  inTicket ? extras : own + extras,
                  !item.needsKitchen(),
                  item.service(),
                  options,
                  item.parts(),
                  item.station(),
                  goods == null ? null : goods.warrantyMonths(),
                  inTicket && weighed != null
                      ? new Weighed(weighed.measured(), weighed.measure(), 0)
                      : weighed,
                  group == null || saved == 0 ? null : new GroupPrice(group.name(), saved),
                  inTicket && buffet != null ? new InTicket(buffet.planId(), own) : null));
        }
      }
    }
    if (!problems.isEmpty()) {
      throw BusinessException.conflict(
          "ITEMS_UNAVAILABLE", "Chưa gửi được: " + String.join("; ", problems));
    }
    return quotes;
  }

  /** Hàng đã bán trên sàn. Hết hàng, thiếu tồn không chặn: quán vẫn phải giao. */
  static Map<UUID, Offer> offers(StoreMenu menu, SalesChannel channel, Map<UUID, String> names) {
    var items = new HashMap<UUID, StoreMenu.Item>();
    var placeOf = new HashMap<UUID, StoreMenu.Category>();
    menu.categories()
        .forEach(c ->
            c.items()
                .forEach(i -> {
                  items.put(i.id(), i);
                  placeOf.put(i.id(), c);
                }));
    var asking =
        menu.optionGroups().stream()
            .filter(g -> g.minSelect() > 0)
            .map(StoreMenu.OptionGroup::id)
            .collect(Collectors.toSet());
    var offers = new HashMap<UUID, Offer>();
    names.forEach((id, name) -> {
      var item = items.get(id);
      var problem =
          item == null ? " đã ngừng bán" : notImportable(item, placeOf.get(id), channel, asking);
      offers.put(
          id,
          item == null || problem != null
              ? new Offer(name, null, name + problem)
              : new Offer(name, plain(item, item.on(channel).price()), null));
    });
    return offers;
  }

  private static @Nullable String notImportable(
      StoreMenu.Item item,
      StoreMenu.@Nullable Category place,
      SalesChannel channel,
      Set<UUID> asking) {
    var outside = outsideTicket(place, null);
    if (outside != null) {
      return outside;
    }
    if (item.measure() != null) {
      return " bán theo cân, chưa ghi từ file được";
    }
    if (item.optionGroupIds().stream().anyMatch(asking::contains)) {
      return " bắt buộc chọn tùy chọn, chưa ghi từ file được";
    }
    if (!item.soldOn(channel)) {
      return notSold(channel, false);
    }
    return item.needsKitchen() ? " phải qua bếp, chưa ghi từ file được" : null;
  }

  private static Quote plain(StoreMenu.Item item, long price) {
    var goods = item.goods();
    return new Quote(
        item.id(),
        item.name(),
        price,
        !item.needsKitchen(),
        item.service(),
        List.of(),
        item.parts(),
        item.station(),
        goods == null ? null : goods.warrantyMonths(),
        null,
        null,
        null);
  }

  private static boolean covers(@Nullable Buffet buffet, StoreMenu.@Nullable Category place) {
    return buffet != null && place != null && buffet.categoryIds().contains(place.id());
  }

  /** Vì sao món này không gọi được ở bàn có hay không có vé; null là gọi được. */
  private static @Nullable String outsideTicket(
      StoreMenu.@Nullable Category place, @Nullable Buffet buffet) {
    if (place != null && place.tickets()) {
      return " là vé, hãy dùng Bán vé";
    }
    if (buffet != null && covers(buffet, place)) {
      return buffet.taking() ? null : " đã hết giờ nhận món theo vé";
    }
    return place != null && place.ticketOnly() ? " chỉ bán kèm vé" : null;
  }

  static Tickets tickets(StoreMenu menu, UUID planId, List<UUID> itemIds) {
    var plan =
        menu.buffets().stream()
            .filter(b -> b.id().equals(planId))
            .findFirst()
            .orElseThrow(BusinessException::notFound);
    Map<UUID, StoreMenu.Item> onSale =
        menu.ticketsOf(plan)
            .filter(i -> i.soldOn(SalesChannel.DIRECT) && !i.soldOut())
            .collect(Collectors.toMap(StoreMenu.Item::id, Function.identity()));
    var quotes =
        itemIds.stream()
            .map(onSale::get)
            .map(i -> {
              if (i == null) {
                throw BusinessException.conflict(
                    "ITEMS_UNAVAILABLE", "Có vé đã ngừng bán, hãy chọn lại");
              }
              return new Quote(
                  i.id(), i.name(), i.price(), true, false, List.of(), List.of(), null, null, null,
                  null, null);
            })
            .toList();
    return new Tickets(
        plan.name(),
        plan.minutes(),
        plan.lastOrderMinutes(),
        Set.copyOf(plan.categoryIds()),
        onSale.values().stream()
            .mapToLong(StoreMenu.Item::price)
            .filter(p -> p > 0)
            .min()
            .orElse(0),
        quotes);
  }

  private static long amount(long rate, @Nullable Weighed weighed) {
    return weighed == null ? rate : Measure.share(rate, weighed.measured());
  }

  /** Tính từ giá thường, không từ giá đang có lịch: hai lần giảm không cộng dồn. */
  private static long groupPrice(
      StoreMenu.Item item, SalesChannel channel, @Nullable PriceGroupView group) {
    if (group == null || !channel.wholesale()) {
      return Long.MAX_VALUE;
    }
    var now = item.on(channel);
    return group.price(item.id(), now.schedule() == null ? now.price() : item.usualPrice());
  }

  private static @Nullable Weighed weigh(StoreMenu.Item item, Choice choice, long rate) {
    var measure = item.measure();
    var measured = choice.measured();
    return measure == null || measured == null ? null : new Weighed(measured, measure, rate);
  }

  private static String notSold(SalesChannel channel, boolean guest) {
    if (guest) {
      return " đã ngừng bán";
    }
    return channel == SalesChannel.DIRECT
        ? " không bán tại cửa hàng này"
        : " chưa bật bán trên " + channel.title();
  }

  /** Các cỡ, màu của một sản phẩm cộng chung số lượng. */
  private static UUID sharedWith(StoreMenu.Item item) {
    return Objects.requireNonNullElse(item.productId(), item.id());
  }

  /** Giá sỉ chỉ làm rẻ đi, không cộng dồn với lịch hay giá riêng (docs/specs/CAT-10). */
  static long unitPrice(StoreMenu.Item item, SalesChannel channel, int quantity) {
    long price = item.on(channel).price();
    var goods = item.goods();
    if (goods == null || goods.tiers() == null || !channel.wholesale()) {
      return price;
    }
    return goods.tiers().stream()
        .filter(t -> quantity >= t.from())
        .mapToLong(Menu.QuantityPrice::price)
        .reduce(price, Math::min);
  }

  /** Tên các tùy chọn đã chọn mà kênh không bán. */
  private static List<String> unlisted(
      StoreMenu.Item item,
      Map<UUID, StoreMenu.OptionGroup> groups,
      List<UUID> optionIds,
      SalesChannel channel) {
    return item.optionGroupIds().stream()
        .map(groups::get)
        .filter(Objects::nonNull)
        .flatMap(g -> g.options().stream())
        .filter(o -> optionIds.contains(o.id()) && !o.soldOn(channel))
        .map(StoreMenu.Option::name)
        .toList();
  }

  /** Null nếu chọn trùng, chọn thứ đã hết hoặc không thuộc món, hay sai số lượng của một nhóm. */
  private static @Nullable List<QuotedOption> pick(
      StoreMenu.Item item,
      Map<UUID, StoreMenu.OptionGroup> groups,
      List<UUID> optionIds,
      SalesChannel channel,
      boolean guest) {
    var wanted = new HashSet<>(optionIds);
    var picked = new ArrayList<QuotedOption>();
    for (var groupId : item.optionGroupIds()) {
      var group = groups.get(groupId);
      if (group == null) {
        return null;
      }
      int before = picked.size();
      for (var option : group.options()) {
        boolean left = guest ? option.guestsMayPick() : !option.soldOut();
        if (left && option.soldOn(channel) && wanted.contains(option.id())) {
          picked.add(new QuotedOption(option.id(), option.name(), option.price()));
        }
      }
      int count = picked.size() - before;
      if (count < group.minSelect() || count > group.maxSelect()) {
        return null;
      }
    }
    return picked.size() == optionIds.size() ? picked : null;
  }
}
