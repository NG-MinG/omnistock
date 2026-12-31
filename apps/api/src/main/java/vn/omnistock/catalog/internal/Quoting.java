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
import vn.omnistock.catalog.MenuQuotes.Choice;
import vn.omnistock.catalog.MenuQuotes.GroupPrice;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.catalog.MenuQuotes.QuotedOption;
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
      @Nullable PriceGroupView group) {
    Map<UUID, StoreMenu.Item> items =
        menu.categories().stream()
            .flatMap(c -> c.items().stream())
            .collect(Collectors.toMap(StoreMenu.Item::id, Function.identity()));
    Map<UUID, StoreMenu.OptionGroup> groups =
        menu.optionGroups().stream()
            .collect(Collectors.toMap(StoreMenu.OptionGroup::id, Function.identity()));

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
        problems.add("có hàng đã ngừng bán");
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
          // Khách tự đặt thì theo giá đã thấy, kể cả qua đường dẫn Facebook, Zalo
          // (docs/specs/CHN-9).
          int together = guest ? 1 : bought.getOrDefault(sharedWith(item), 1);
          long usual = unitPrice(item, channel, together);
          long rate = Math.min(usual, groupPrice(item, channel, group));
          var weighed = weigh(item, choice, rate);
          long own = amount(rate, weighed);
          long saved = amount(usual, weighed) - own;
          long extras = options.stream().mapToLong(QuotedOption::price).sum();
          quotes.add(
              new Quote(
                  item.id(),
                  item.name(),
                  own + extras,
                  item.service(),
                  options,
                  item.parts(),
                  goods == null ? null : goods.warrantyMonths(),
                  weighed,
                  group == null || saved == 0 ? null : new GroupPrice(group.name(), saved)));
        }
      }
    }
    if (!problems.isEmpty()) {
      throw BusinessException.conflict(
          "ITEMS_UNAVAILABLE", "Chưa gửi được: " + String.join("; ", problems));
    }
    return quotes;
  }

  /** Hàng đã bán trên sàn. Hết hàng, thiếu tồn không chặn: cửa hàng vẫn phải giao. */
  static Map<UUID, Offer> offers(StoreMenu menu, SalesChannel channel, Map<UUID, String> names) {
    var items = new HashMap<UUID, StoreMenu.Item>();
    menu.categories().forEach(c -> c.items().forEach(i -> items.put(i.id(), i)));
    var asking =
        menu.optionGroups().stream()
            .filter(g -> g.minSelect() > 0)
            .map(StoreMenu.OptionGroup::id)
            .collect(Collectors.toSet());
    var offers = new HashMap<UUID, Offer>();
    names.forEach((id, name) -> {
      var item = items.get(id);
      var problem = item == null ? " đã ngừng bán" : notImportable(item, channel, asking);
      offers.put(
          id,
          item == null || problem != null
              ? new Offer(name, null, name + problem)
              : new Offer(name, plain(item, item.on(channel).price()), null));
    });
    return offers;
  }

  private static @Nullable String notImportable(
      StoreMenu.Item item, SalesChannel channel, Set<UUID> asking) {
    if (item.measure() != null) {
      return " bán theo cân, chưa ghi từ file được";
    }
    if (item.optionGroupIds().stream().anyMatch(asking::contains)) {
      return " bắt buộc chọn tùy chọn, chưa ghi từ file được";
    }
    if (!item.soldOn(channel)) {
      return notSold(channel, false);
    }
    return null;
  }

  private static Quote plain(StoreMenu.Item item, long price) {
    var goods = item.goods();
    return new Quote(
        item.id(),
        item.name(),
        price,
        item.service(),
        List.of(),
        item.parts(),
        goods == null ? null : goods.warrantyMonths(),
        null,
        null);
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
        ? " không bán tại chi nhánh này"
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

  /**
   * Null nếu chọn trùng, chọn thứ đã hết hoặc không thuộc mặt hàng, hay sai số lượng của một nhóm.
   */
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
