package vn.omnistock.catalog.internal;

import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.StoreDirectory;

/** Mặt hàng nào bán ở kênh nào, cửa hàng nào. Quy tắc 12 tới 16 của docs/specs/CHN-0. */
@Service
@RequiredArgsConstructor
class ChannelService {
  /**
   * @param listed mức chung
   * @param differing số cửa hàng đang đặt khác mức chung
   */
  record ChannelListingView(UUID itemId, SalesChannel channel, boolean listed, int differing) {}

  private final ChannelPriceRepository shared;
  private final StoreChannelPriceRepository own;
  private final ItemRepository items;
  private final StoreDirectory stores;
  private final GoodsRules rules;
  private final AuditLog audit;

  /** Chỉ những chỗ khác mặc định: không bán, hoặc có cửa hàng đặt khác. */
  @Transactional(readOnly = true)
  public List<ChannelListingView> listings(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    var off =
        shared.findAllByListedFalse().stream().map(ChannelPrice::id).collect(Collectors.toSet());
    var differing = new HashMap<ChannelPrice.Key, Integer>();
    off.forEach(key -> differing.put(key, 0));
    for (var row : own.findAllByListedNotNull()) {
      var key = new ChannelPrice.Key(row.id().itemId(), row.id().channel());
      if (Boolean.valueOf(off.contains(key)).equals(row.listed())) {
        differing.merge(key, 1, Integer::sum);
      }
    }
    return differing.entrySet().stream()
        .map(e ->
            new ChannelListingView(
                e.getKey().itemId(), e.getKey().channel(), !off.contains(e.getKey()), e.getValue()))
        .toList();
  }

  @Transactional
  public void list(
      CurrentUser user, Set<UUID> itemIds, Set<SalesChannel> channels, boolean listed) {
    rules.requireSharedMenuEditor(user);
    var names = names(itemIds);
    var rows = sharedRows(itemIds);
    var changed = new ArrayList<ChannelPrice>();
    for (var key : keys(itemIds, channels)) {
      var row = rows.getOrDefault(key, new ChannelPrice(key));
      if (row.listed() != listed) {
        row.list(listed);
        changed.add(row);
      }
    }
    shared.saveAll(changed);
    record(user, null, channels, listed, changed.stream().map(ChannelPrice::itemId), names);
  }

  @Transactional
  public void listAt(
      CurrentUser user,
      UUID storeId,
      Set<UUID> itemIds,
      Set<SalesChannel> channels,
      boolean listed) {
    rules.requireStoreMenuEditor(user);
    stores.requireAccess(user, storeId);
    var names = names(itemIds);
    var sharedRows = sharedRows(itemIds);
    var rows =
        own.findAllByIdStoreIdAndIdItemIdIn(storeId, itemIds).stream()
            .collect(Collectors.toMap(StoreChannelPrice::id, Function.identity()));
    var changed = new ArrayList<StoreChannelPrice>();
    for (var key : keys(itemIds, channels)) {
      var ownKey = new StoreChannelPrice.Key(storeId, key.itemId(), key.channel());
      var row = rows.getOrDefault(ownKey, new StoreChannelPrice(ownKey));
      var sharedRow = sharedRows.get(key);
      boolean usual = sharedRow == null || sharedRow.listed();
      var now = row.listed();
      if ((now == null ? usual : now) != listed) {
        // Trùng mức chung thì bỏ mức riêng, để lần sau đổi chung cửa hàng này theo cùng.
        row.list(listed == usual ? null : listed);
        changed.add(row);
      }
    }
    own.saveAll(changed);
    record(user, storeId, channels, listed, changed.stream().map(r -> r.id().itemId()), names);
  }

  /** Loại mới của một sản phẩm không tự lên kênh mà mọi loại cũ đều không bán. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void followSiblings(Collection<UUID> siblings, Collection<UUID> added) {
    if (siblings.isEmpty() || added.isEmpty()) {
      return;
    }
    var all = Set.copyOf(siblings);
    sharedRows(all).values().stream()
        .filter(row -> !row.listed())
        .collect(Collectors.groupingBy(ChannelPrice::channel, Collectors.counting()))
        .forEach((channel, count) -> {
          if (count == all.size()) {
            for (var id : added) {
              var row = new ChannelPrice(new ChannelPrice.Key(id, channel));
              row.list(false);
              shared.save(row);
            }
          }
        });
  }

  private Map<UUID, String> names(Set<UUID> itemIds) {
    var names = items.findAllById(itemIds).stream().collect(Collectors.toMap(Item::id, Item::name));
    if (names.size() < itemIds.size()) {
      throw BusinessException.notFound();
    }
    return names;
  }

  private Map<ChannelPrice.Key, ChannelPrice> sharedRows(Set<UUID> itemIds) {
    return shared.findAllByIdItemIdIn(itemIds).stream()
        .collect(Collectors.toMap(ChannelPrice::id, Function.identity()));
  }

  private static List<ChannelPrice.Key> keys(Set<UUID> itemIds, Set<SalesChannel> channels) {
    return itemIds.stream()
        .sorted() // hai người đổi cùng lúc thì khóa theo cùng thứ tự
        .flatMap(id -> EnumSet.copyOf(channels).stream().map(c -> new ChannelPrice.Key(id, c)))
        .toList();
  }

  private void record(
      CurrentUser user,
      @Nullable UUID storeId,
      Set<SalesChannel> channels,
      boolean listed,
      Stream<UUID> changed,
      Map<UUID, String> names) {
    var changedItems =
        changed.distinct().map(id -> Map.of("id", id, "name", names.getOrDefault(id, ""))).toList();
    if (changedItems.isEmpty()) {
      return;
    }
    var payload = new HashMap<String, Object>();
    if (storeId != null) {
      payload.put("storeId", storeId);
    }
    payload.put("channels", EnumSet.copyOf(channels));
    payload.put("listed", listed);
    payload.put("items", changedItems);
    audit.record(user.userId(), "CHANNEL_LISTING_CHANGED", payload);
  }
}
