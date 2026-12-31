package vn.omnistock.catalog.internal;

import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MarketItems;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.catalog.internal.ItemRepository.CodedItem;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;

/** Ghép mã hàng của sàn. Quy tắc 10 tới 15 của docs/specs/CHN-7. */
@Service
@RequiredArgsConstructor
class ChannelItemService implements MarketItems {
  /**
   * @param code khóa máy chủ trả ở lúc xem trước
   * @param version trống khi ghép lần đầu
   */
  record Wanted(String code, String label, UUID itemId, int quantity, @Nullable Integer version) {}

  record ChannelItemView(
      String code,
      String label,
      UUID itemId,
      String itemName,
      boolean itemActive,
      int quantity,
      int version) {}

  private final ChannelItemRepository matches;
  private final ItemRepository items;
  private final MenuService menu;
  private final GoodsRules rules;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<ChannelItemView> all(CurrentUser user, SalesChannel channel) {
    rules.requireSharedMenuEditor(user);
    requireReadable(channel);
    return views(matches.findAllByIdChannel(channel));
  }

  /** Lưu cả lô hoặc không gì cả. Gửi lại đúng nội dung thì không đổi gì. */
  @Transactional
  public List<ChannelItemView> save(CurrentUser user, SalesChannel channel, List<Wanted> wanted) {
    rules.requireSharedMenuEditor(user);
    requireReadable(channel);
    var targets = requireMatchable(wanted.stream().map(Wanted::itemId).collect(Collectors.toSet()));
    var current = rows(channel, wanted.stream().map(Wanted::code).toList());
    var names = names(current.values());
    var saved =
        wanted.stream()
            .sorted(Comparator.comparing(Wanted::code)) // hai người cùng lưu thì khóa cùng thứ tự
            .map(w -> save(user, channel, w, current.get(w.code()), targets, names))
            .toList();
    matches.flush();
    return views(saved);
  }

  private ChannelItem save(
      CurrentUser user,
      SalesChannel channel,
      Wanted wanted,
      @Nullable ChannelItem row,
      Map<UUID, Item> targets,
      Map<UUID, String> names) {
    if (row != null && row.isFor(wanted.itemId(), wanted.quantity())) {
      return row;
    }
    if (row != null && !Objects.equals(row.version(), wanted.version())) {
      throw BusinessException.conflict(
          "EDIT_CONFLICT", "Người khác vừa ghép lại " + row.label() + ", hãy tải lại");
    }
    var target = Objects.requireNonNull(targets.get(wanted.itemId()));
    var payload = new HashMap<String, Object>();
    payload.put("channel", channel);
    payload.put("name", wanted.label());
    payload.put("to", side(target.id(), target.name(), wanted.quantity()));
    if (row != null) {
      payload.put("from", side(row.itemId(), names.getOrDefault(row.itemId(), ""), row.quantity()));
      row.match(wanted.label(), wanted.itemId(), wanted.quantity());
    }
    var saved =
        row != null
            ? row
            : matches.save(
                new ChannelItem(
                    new ChannelItem.Key(channel, wanted.code()),
                    wanted.label(),
                    wanted.itemId(),
                    wanted.quantity()));
    audit.record(user.userId(), "CHANNEL_ITEM_MATCHED", payload);
    return saved;
  }

  private static Map<String, Object> side(UUID itemId, String name, int quantity) {
    return Map.of("itemId", itemId, "item", name, "quantity", quantity);
  }

  /** Hàng cân không bao giờ ghi từ file được; lý do khác có thể hết nên chỉ báo lúc nhập. */
  private Map<UUID, Item> requireMatchable(Set<UUID> itemIds) {
    var found =
        items.findAllById(itemIds).stream()
            .collect(Collectors.toMap(Item::id, Function.identity()));
    if (found.size() < itemIds.size()) {
      throw BusinessException.notFound();
    }
    found.values().stream()
        .filter(i -> i.measure() != null)
        .findFirst()
        .ifPresent(i -> {
          throw BusinessException.conflict(
              "NOT_MATCHABLE", i.name() + " bán theo cân, chưa ghép với hàng trên sàn được");
        });
    return found;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<Listing, Match> match(SalesChannel channel, Collection<Listing> listings) {
    requireReadable(channel);
    var keys =
        listings.stream().distinct().collect(Collectors.toMap(Function.identity(), ListingKey::of));
    var saved = rows(channel, keys.values().stream().map(ListingKey::code).distinct().toList());
    var unknown =
        keys.values().stream()
            .filter(k -> !saved.containsKey(k.code()))
            .map(ListingKey::sku)
            .filter(Objects::nonNull)
            .distinct()
            .toList();
    Map<String, UUID> byBarcode =
        unknown.isEmpty()
            ? Map.of()
            : items.findCodes(unknown).stream()
                .collect(Collectors.toMap(CodedItem::code, CodedItem::itemId));
    var found = new HashMap<Listing, Match>();
    keys.forEach((listing, key) -> {
      var row = saved.get(key.code());
      found.put(
          listing,
          row != null
              ? new Match(key.code(), key.label(), row.itemId(), row.quantity(), row.version())
              : new Match(
                  key.code(),
                  key.label(),
                  key.sku() == null ? null : byBarcode.get(key.sku()),
                  1,
                  null));
    });
    return found;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public List<Mapped> mappings(SalesChannel channel) {
    requireReadable(channel);
    return views(matches.findAllByIdChannel(channel)).stream()
        .map(v ->
            new Mapped(v.code(), v.label(), v.itemId(), v.quantity(), v.itemName(), v.itemActive()))
        .toList();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, Offer> offers(UUID storeId, SalesChannel channel, Set<UUID> itemIds) {
    if (itemIds.isEmpty()) {
      return Map.of();
    }
    return Quoting.offers(menu.loadStoreMenu(storeId), channel, menu.names(itemIds, Set.of()));
  }

  private Map<String, ChannelItem> rows(SalesChannel channel, Collection<String> codes) {
    return codes.isEmpty()
        ? Map.of()
        : matches.findAllByIdChannelAndIdCodeIn(channel, codes).stream()
            .collect(Collectors.toMap(r -> r.id().code(), Function.identity()));
  }

  private Map<UUID, String> names(Collection<ChannelItem> rows) {
    return items.findAllById(rows.stream().map(ChannelItem::itemId).distinct().toList()).stream()
        .collect(Collectors.toMap(Item::id, Item::name));
  }

  private List<ChannelItemView> views(List<ChannelItem> rows) {
    var targets =
        items.findAllById(rows.stream().map(ChannelItem::itemId).distinct().toList()).stream()
            .collect(Collectors.toMap(Item::id, Function.identity()));
    return rows.stream()
        .map(r -> {
          var item = Objects.requireNonNull(targets.get(r.itemId()));
          return new ChannelItemView(
              r.id().code(),
              r.label(),
              r.itemId(),
              item.name(),
              item.active(),
              r.quantity(),
              Objects.requireNonNull(r.version()));
        })
        .sorted(Comparator.comparing(ChannelItemView::label).thenComparing(ChannelItemView::code))
        .toList();
  }

  private static void requireReadable(SalesChannel channel) {
    if (!MarketItems.channels().contains(channel)) {
      throw BusinessException.invalid(
          "NOT_IMPORTABLE", "Chưa nhập được đơn từ file của " + channel.title());
    }
  }
}
