package vn.omnistock.webshop.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.stock.StockHolds;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.webshop.internal.WebOrder.Contact;
import vn.omnistock.webshop.internal.WebOrder.Line;
import vn.omnistock.webshop.internal.WebOrder.Origin;
import vn.omnistock.webshop.internal.WebOrder.Terms;

/** Đơn khách chốt trong tin nhắn Facebook, Zalo, nhân viên nhập hộ (docs/specs/CHN-9). */
@Service
@RequiredArgsConstructor
class ChatOrderService {
  private static final Duration FARTHEST = Duration.ofDays(30);

  record Typed(
      ShopChannel channel,
      Contact contact,
      long deliveryFee,
      @Nullable Instant dueAt,
      List<RoundLine> lines) {}

  private final WebOrderRepository orders;
  private final WebOrderService desk;
  private final WebShopRepository shops;
  private final OrderHolds orderHolds;
  private final StockHolds holds;
  private final MenuQuotes menu;
  private final Settings settings;
  private final AuditLog audit;

  /** Nhập là nhận luôn: không hẹn giờ thì lập đơn bán ngay. Gửi lại thì trả đơn đã có. */
  @Transactional
  public WebOrderView enter(CurrentUser user, UUID storeId, UUID id, Typed typed) {
    desk.requireDesk(user, storeId);
    // Cùng khóa với khách tự đặt, để hai bên không cùng giữ mặt hàng cuối. Chưa mở trang thì không
    // có.
    var shop = shops.lock(storeId);
    var origin = Origin.staff(typed.channel(), user.userId());
    var known = orders.findById(id).orElse(null);
    if (known != null) {
      if (known.storeId().equals(storeId)
          && known.isSame(origin, typed.contact(), typed.dueAt(), typed.lines())
          && known.deliveryFee() == typed.deliveryFee()) {
        return desk.view(known);
      }
      throw BusinessException.conflict("ORDER_REUSED", "Đơn này đã lưu với nội dung khác");
    }
    var now = Instant.now();
    var due = typed.dueAt();
    if (due != null && (due.isBefore(now) || due.isAfter(now.plus(FARTHEST)))) {
      throw BusinessException.invalid(
          "INVALID_TIME", "Giờ hẹn phải sau bây giờ và trong vòng " + FARTHEST.toDays() + " ngày");
    }
    var quotes =
        menu.quote(
            storeId,
            typed.channel().sales(),
            typed.lines().stream()
                .map(l ->
                    new MenuQuotes.Choice(l.itemId(), l.optionIds(), l.quantity(), l.measured()))
                .toList());
    var lines =
        IntStream.range(0, quotes.size())
            .mapToObj(i -> Line.of(typed.lines().get(i), quotes.get(i)))
            .toList();
    long total = Math.addExact(lines.stream().mapToLong(Line::amount).sum(), typed.deliveryFee());
    var order =
        orders.saveAndFlush(
            new WebOrder(
                id,
                storeId,
                origin,
                typed.contact(),
                new Terms(null, null, typed.deliveryFee(), total, due),
                lines,
                WebOrder.Waits.NONE));
    if (due == null) {
      desk.prepare(user, order);
    } else {
      order.accept(user.userId());
      if (shop.filter(WebShop::checkStock).isPresent()) {
        orderHolds.hold(order, quotes);
        holds.holdUntil(id, due.plus(WebOrderService.HOLD_AFTER_DUE));
      }
    }
    // Không ghi tên, số điện thoại, địa chỉ của khách.
    audit.record(
        user.userId(),
        "CHAT_ORDER_CREATED",
        Map.of(
            "orderId",
            id,
            "storeId",
            storeId,
            "channel",
            typed.channel(),
            "deliveryFee",
            typed.deliveryFee(),
            "total",
            total));
    orders.forgetOldGuests(
        storeId, now.minus(settings.at(storeId).time(Setting.GUEST_DETAILS_KEPT)));
    return desk.view(order);
  }
}
