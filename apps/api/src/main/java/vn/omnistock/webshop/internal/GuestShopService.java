package vn.omnistock.webshop.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.catalog.GuestMenu.GuestCategory;
import vn.omnistock.catalog.GuestMenu.GuestItem;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.dining.GuestBookings;
import vn.omnistock.dining.GuestBookings.GuestBooking;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.stock.StockHolds;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.webshop.internal.WebOrder.Contact;
import vn.omnistock.webshop.internal.WebOrder.Line;
import vn.omnistock.webshop.internal.WebOrder.Status;
import vn.omnistock.webshop.internal.WebOrder.Terms;
import vn.omnistock.webshop.internal.WebShop.FeeBy;

/** Khách đặt từ trang web, không đăng nhập. Mọi thứ khách gửi lên đều có thể giả. */
@Service
@RequiredArgsConstructor
class GuestShopService {
  private static final int ORDERS_SHOWN = 10;
  private static final int FORGET_AT_ONCE = 100;

  /**
   * @param quote phiếu báo phí, khi cửa hàng tính theo km
   * @param total số tiền khách đang thấy, gồm phí giao
   */
  record Wanted(
      Contact contact,
      @Nullable UUID zoneId,
      @Nullable String quote,
      @Nullable Instant dueAt,
      long total,
      List<RoundLine> lines) {
    boolean delivery() {
      return contact.address() != null || quote != null;
    }

    Wanted at(@Nullable String address) {
      return new Wanted(contact.at(address), zoneId, quote, dueAt, total, lines);
    }
  }

  private final WebShopRepository shops;
  private final WebOrderRepository orders;
  private final MenuQuotes menu;
  private final StockHolds holds;
  private final StoreDirectory stores;
  private final GuestBookings bookings;
  private final Settings settings;
  private final DeliveryQuotes quotes;
  private final MapService maps;

  @Transactional(readOnly = true)
  public ShopFront front(Guest guest) {
    var shop = find(guest);
    return ShopFront.of(
        shop,
        stores.signForGuests(shop.storeId()),
        settings.at(shop.storeId()),
        maps.providerName().orElse(null));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public GuestMenu menu(Guest guest) {
    var shop = find(guest);
    var full = menu.forGuests(shop.storeId(), SalesChannel.WEB);
    if (!shop.checkStock()) {
      return full;
    }
    var goods =
        full.categories().stream()
            .flatMap(c -> c.items().stream())
            .filter(GuestItem::goods)
            .map(GuestItem::id)
            .toList();
    var left = holds.sellable(shop.storeId(), goods);
    return new GuestMenu(
        full.tenantId(),
        full.categories().stream()
            .map(c ->
                new GuestCategory(
                    c.id(),
                    c.name(),
                    c.hours(),
                    c.serving(),
                    c.ticketOnly(),
                    c.items().stream()
                        .map(i ->
                            i.goods() && left.getOrDefault(i.id(), 1L) <= 0 ? i.outOfStock() : i)
                        .toList()))
            .toList(),
        full.optionGroups(),
        full.buffets());
  }

  @Transactional(readOnly = true)
  public List<GuestWebOrder> mine(Guest guest) {
    return orders
        .findAllByGuestHashAndStoreIdOrderByPlacedAtDescIdDesc(
            guest.deviceHash(), find(guest).storeId(), Limit.of(ORDERS_SHOWN))
        .stream()
        .map(GuestWebOrder::of)
        .toList();
  }

  /** Gửi lại cùng mã và nội dung thì chỉ trả tình trạng hiện tại. */
  @Transactional
  public GuestWebOrder place(Guest guest, UUID id, Wanted sent) {
    // Chưa kiểm phiếu ở đây: đơn đã có thì gửi lại lúc nào cũng được, kể cả khi phiếu quá hạn.
    var wanted =
        sent.quote() == null || sent.contact().address() != null
            ? sent
            : sent.at(DeliveryQuotes.labelOf(sent.quote()));
    var shop = shops.lockBySecret(guest.secret()).orElseThrow(BusinessException::unknownShopCode);
    var known = orders.findById(id);
    if (known.isPresent()) {
      var order = known.get();
      if (order.storeId().equals(shop.storeId())
          && order.isSame(guest.deviceHash(), wanted.contact(), wanted.dueAt(), wanted.lines())) {
        return GuestWebOrder.of(order);
      }
      throw BusinessException.conflict("ORDER_REUSED", "Đơn này đã gửi với nội dung khác");
    }
    var now = Instant.now();
    var rules = settings.at(shop.storeId());
    requireOpen(shop, wanted, now, rules.time(Setting.WEB_ORDER_AHEAD));
    requireRoom(shop, guest, wanted, now, rules);

    var priced = quote(shop, wanted.lines());
    var lines =
        IntStream.range(0, priced.size())
            .mapToObj(i -> line(wanted.lines().get(i), priced.get(i)))
            .toList();
    var terms = terms(shop, guest, wanted, lines.stream().mapToLong(Line::amount).sum());
    var order =
        new WebOrder(
            id,
            shop.storeId(),
            guest.deviceHash(),
            wanted.contact(),
            terms,
            lines,
            new WebOrder.Waits(
                rules.time(Setting.WEB_ORDER_WAITS), rules.time(Setting.WEB_SCHEDULED_WAITS)));
    if (shop.checkStock()) {
      hold(order, priced);
    }
    forgetOldGuests(shop.storeId(), now.minus(rules.time(Setting.GUEST_DETAILS_KEPT)));
    return GuestWebOrder.of(orders.saveAndFlush(order));
  }

  @Transactional
  public GuestWebOrder withdraw(Guest guest, UUID id) {
    var order =
        orders
            .lock(id, find(guest).storeId())
            .filter(o -> o.guestHash().equals(guest.deviceHash()))
            .orElseThrow(BusinessException::notFound);
    if (order.status() == Status.CANCELLED) {
      return GuestWebOrder.of(order);
    }
    order.require("Quán đã nhận đơn này, bạn gọi quán để hủy giúp", Status.WAITING);
    order.withdraw();
    holds.holdUntil(id, Instant.now());
    return GuestWebOrder.of(order);
  }

  @Transactional(readOnly = true)
  public List<GuestBooking> myBookings(Guest guest) {
    return bookings.mine(find(guest).storeId(), guest.deviceHash());
  }

  /** Khóa trang trước, để đếm số lần đặt đang chờ là đúng. */
  @Transactional
  public GuestBooking book(Guest guest, UUID id, GuestBookings.Wish wish) {
    var shop = shops.lockBySecret(guest.secret()).orElseThrow(BusinessException::unknownShopCode);
    var sent =
        bookings.mine(shop.storeId(), guest.deviceHash()).stream().anyMatch(b -> b.id().equals(id));
    if (!sent) { // gửi lại thì không xét giờ nữa
      if (!shop.booking()) {
        throw BusinessException.conflict(
            "BOOKING_NOT_OFFERED", "Cửa hàng chưa nhận đặt bàn qua trang này, bạn gọi điện nhé");
      }
      var rules = settings.at(shop.storeId());
      var notice = rules.time(Setting.GUEST_BOOKING_NOTICE);
      var furthest = rules.time(Setting.GUEST_BOOKING_AHEAD);
      if (!shop.canSeat(wish.startsAt(), Instant.now(), notice, furthest)) {
        throw BusinessException.conflict(
            "TIME_NOT_AVAILABLE",
            "Đặt bàn từ %s tới %s, trước ít nhất %d phút và không quá %d ngày"
                .formatted(
                    WebShop.clock(shop.opensAt()),
                    WebShop.clock(shop.closesAt()),
                    notice.toMinutes(),
                    furthest.toDays()));
      }
    }
    return bookings.request(shop.storeId(), guest.deviceHash(), id, wish);
  }

  @Transactional
  public GuestBooking withdrawBooking(Guest guest, UUID id) {
    return bookings.withdraw(find(guest).storeId(), guest.deviceHash(), id);
  }

  private WebShop find(Guest guest) {
    return shops.findBySecret(guest.secret()).orElseThrow(BusinessException::unknownShopCode);
  }

  private static void requireOpen(WebShop shop, Wanted wanted, Instant now, Duration furthest) {
    if (!shop.accepting()) {
      throw BusinessException.conflict("SHOP_PAUSED", "Cửa hàng đang tạm nghỉ nhận đơn");
    }
    if (wanted.delivery() ? !shop.delivery() : !shop.pickup()) {
      throw BusinessException.conflict(
          "WAY_NOT_OFFERED", "Cửa hàng vừa đổi cách nhận hàng, hãy tải lại trang");
    }
    if (!shop.canServe(wanted.dueAt(), now, furthest)) {
      throw BusinessException.conflict(
          "TIME_NOT_AVAILABLE",
          "Cửa hàng nhận đơn từ %s tới %s, hẹn trước ít nhất %d phút và không quá %d ngày"
              .formatted(
                  WebShop.clock(shop.opensAt()),
                  WebShop.clock(shop.closesAt()),
                  shop.leadMinutes(),
                  furthest.toDays()));
    }
  }

  private void requireRoom(
      WebShop shop, Guest guest, Wanted wanted, Instant now, Settings.InForce rules) {
    int most = rules.count(Setting.WEB_GUEST_WAITING);
    if (orders.countWaitingFrom(shop.storeId(), guest.deviceHash(), wanted.contact().phone(), now)
        >= most) {
      throw BusinessException.conflict(
          "TOO_MANY_WAITING",
          "Bạn đang có " + most + " đơn chờ cửa hàng nhận, hãy đợi hoặc gọi cửa hàng");
    }
    if (orders.countWaiting(shop.storeId(), now) >= rules.count(Setting.WEB_STORE_WAITING)) {
      throw BusinessException.conflict(
          "SHOP_BUSY", "Cửa hàng đang quá nhiều đơn chờ, bạn thử lại sau ít phút");
    }
  }

  private List<MenuQuotes.Quote> quote(WebShop shop, List<RoundLine> lines) {
    return menu.quoteForGuests(
        shop.storeId(),
        SalesChannel.WEB,
        lines.stream().map(l -> new MenuQuotes.Choice(l.itemId(), l.optionIds())).toList());
  }

  private static Line line(RoundLine wanted, MenuQuotes.Quote quote) {
    return new Line(
        wanted.itemId(),
        wanted.optionIds(),
        wanted.quantity(),
        wanted.note(),
        quote.name(),
        quote.details(),
        quote.unitPrice());
  }

  private Terms terms(WebShop shop, Guest guest, Wanted wanted, long goods) {
    if (goods < shop.minTotal()) {
      throw BusinessException.conflict("BELOW_MINIMUM", "Đơn chưa đủ mức tối thiểu của cửa hàng");
    }
    var delivery = delivery(shop, guest, wanted);
    long fee =
        delivery.freeFrom() != null && goods >= delivery.freeFrom() ? 0 : delivery.standardFee();
    long total = Math.addExact(goods, fee);
    if (total != wanted.total()) {
      throw BusinessException.conflict(
          "TOTAL_CHANGED", "Giá hoặc phí giao vừa đổi, hãy xem lại tổng tiền rồi gửi lại");
    }
    return new Terms(delivery.zone(), delivery.metres(), fee, total, wanted.dueAt());
  }

  private record Delivery(
      @Nullable String zone, @Nullable Integer metres, long standardFee, @Nullable Long freeFrom) {
    static final Delivery PICKUP = new Delivery(null, null, 0, null);
  }

  private Delivery delivery(WebShop shop, Guest guest, Wanted wanted) {
    if (!wanted.delivery()) {
      return Delivery.PICKUP;
    }
    var now = shop.settings();
    if (shop.feeBy() == FeeBy.ZONE) {
      if (wanted.quote() != null) {
        throw quoteGone();
      }
      return zoneFee(shop, wanted, now);
    }
    if (wanted.quote() == null) {
      throw BusinessException.conflict(
          "QUOTE_NEEDED", "Cửa hàng tính phí giao theo quãng đường, hãy chọn địa chỉ từ gợi ý");
    }
    var quote =
        quotes
            .read(wanted.quote(), shop.storeId(), guest.deviceHash(), shop.place(), Instant.now())
            .orElseThrow(GuestShopService::quoteGone);
    if (quote.metres() == null) {
      // Chính máy chủ đã xác nhận là không đo được; ghi vào đơn để quán nhìn lại khu vực khách
      // chọn.
      var guess = zoneFee(shop, wanted, now);
      return new Delivery(
          guess.zone() + ", chưa đo được quãng đường", null, guess.standardFee(), guess.freeFrom());
    }
    if (wanted.zoneId() != null || !Objects.equals(wanted.contact().address(), quote.label())) {
      throw quoteGone();
    }
    return new Delivery(
        null,
        quote.metres(),
        now.feeAt(quote.metres()).orElseThrow(() -> GuestDeliveryService.tooFar(now)),
        now.freeShipFromAt(quote.metres()));
  }

  private static Delivery zoneFee(WebShop shop, Wanted wanted, WebShop.Settings now) {
    if (wanted.contact().address() == null) {
      throw quoteGone(); // phiếu "chưa đo được" mà không kèm địa chỉ tự gõ
    }
    var zone =
        shop.zone(wanted.zoneId())
            .orElseThrow(() ->
                BusinessException.conflict(
                    "ZONE_GONE", "Khu vực giao này vừa thay đổi, hãy chọn lại"));
    return new Delivery(zone.name(), null, zone.fee(), now.freeShipFromAt(null));
  }

  private static BusinessException quoteGone() {
    return BusinessException.conflict(
        "QUOTE_GONE", "Phí giao vừa hết hiệu lực, hãy chọn lại địa chỉ để tính lại");
  }

  private void hold(WebOrder order, List<MenuQuotes.Quote> quotes) {
    var wanted =
        IntStream.range(0, quotes.size())
            .filter(i -> quotes.get(i).goods())
            .mapToObj(
                i -> new StockHolds.Wanted(quotes.get(i).itemId(), order.lines().get(i).quantity()))
            .toList();
    var lacking = holds.hold(order.storeId(), order.id(), order.expiresAt(), wanted);
    if (!lacking.isEmpty()) {
      throw BusinessException.conflict(
          "OUT_OF_STOCK",
          "Không còn đủ: "
              + quotes.stream()
                  .filter(q -> lacking.contains(q.itemId()))
                  .map(MenuQuotes.Quote::name)
                  .distinct()
                  .collect(Collectors.joining(", ")));
    }
  }

  /** Không có việc nền: cửa hàng còn nhận đơn thì thông tin cũ còn được dọn. */
  private void forgetOldGuests(UUID storeId, Instant before) {
    orders
        .findToForget(storeId, before, Limit.of(FORGET_AT_ONCE))
        .forEach(o -> o.forgetGuest(PhoneNumber.masked(o.phone())));
  }
}
