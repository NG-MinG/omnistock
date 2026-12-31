package vn.omnistock.webshop.internal;

import java.text.NumberFormat;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.GuestMenu.GuestItem;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.TenantContext;

/** Thẻ xem trước của trang đặt hàng, hoặc của một mặt hàng. Không có gì ngoài thứ khách đã thấy. */
@Service
@RequiredArgsConstructor
class ShareService {
  private static final Locale VIETNAMESE = Locale.of("vi", "VN");

  private final WebShopRepository shops;
  private final StoreDirectory stores;
  private final MenuQuotes menu;
  private final WebProperties web;

  /** Trống: đường dẫn đã đổi hoặc không có. */
  @Transactional(readOnly = true)
  public Optional<ShareCard> card(Guest guest, ShopChannel channel, @Nullable UUID itemId) {
    return shops
        .findBySecret(guest.secret())
        .map(shop -> {
          var store = stores.signForGuests(shop.storeId());
          var code = new PublicCode(TenantContext.current().orElseThrow(), guest.secret()).text();
          var item =
              itemId == null
                  ? Optional.<GuestItem>empty()
                  : menu.forGuests(shop.storeId(), channel.sales()).categories().stream()
                      .flatMap(c -> c.items().stream())
                      .filter(i -> i.id().equals(itemId))
                      .findFirst();
          return new ShareCard(
              item.map(i -> i.name() + " – " + money(i.price())).orElse(store.name()),
              item.map(i -> i.description() == null ? store.name() : i.description())
                  .orElse(store.address()),
              image(item.map(GuestItem::photoId).orElse(null), store.logoId()),
              origin("/s/" + code + query(channel, item.orElse(null))),
              target(code, channel, item.orElse(null)));
        });
  }

  static String target(String code, ShopChannel channel, @Nullable GuestItem item) {
    return "/#shop="
        + code
        + (channel == ShopChannel.WEB ? "" : "&from=" + from(channel))
        + (item == null ? "" : "&item=" + item.id());
  }

  private static String query(ShopChannel channel, @Nullable GuestItem item) {
    var parts =
        Stream.of(
                channel == ShopChannel.WEB ? "" : "from=" + from(channel),
                item == null ? "" : "item=" + item.id())
            .filter(p -> !p.isEmpty())
            .toList();
    return parts.isEmpty() ? "" : "?" + String.join("&", parts);
  }

  private static String from(ShopChannel channel) {
    return channel.name().toLowerCase(Locale.ROOT);
  }

  private @Nullable String image(@Nullable UUID photo, @Nullable UUID logo) {
    var id = photo == null ? logo : photo;
    return id == null
        ? null
        : origin(
            "/api/v1/public/photos/%s/%s/large"
                .formatted(TenantContext.current().orElseThrow(), id));
  }

  private @Nullable String origin(String path) {
    return web.orderOrigin().isEmpty() ? null : web.orderOrigin() + path;
  }

  private static String money(long amount) {
    return NumberFormat.getIntegerInstance(VIETNAMESE).format(amount) + " ₫";
  }
}
