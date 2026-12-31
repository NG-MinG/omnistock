package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Bán vé, đổi loại vé, thêm giờ ăn. Quy tắc và quyền: docs/specs/DIN-9. */
@Service
@RequiredArgsConstructor
class BuffetService {
  private record SoldTicket(String name, int quantity) {}

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderRoundRepository rounds;
  private final OrderEventRepository events;
  private final CancelRequestRepository cancelRequests;
  private final OrderDiscountRepository discounts;
  private final BuffetExtensionRepository extensions;
  private final BuffetBook book;
  private final BillService bills;
  private final OrderPricing pricing;
  private final OrderService service;
  private final MenuQuotes menu;
  private final StoreDirectory stores;
  private final Settings settings;
  private final AuditLog audit;

  /**
   * @param saleId cũng là mã lượt gọi, nên gửi lại không bán hai lần
   * @param wanted số lượng từng vé
   * @param guests số khách của bàn; bắt buộc ở lần bán đầu
   */
  @Transactional
  public OrderView sell(
      CurrentUser user,
      UUID storeId,
      UUID orderId,
      UUID saleId,
      UUID planId,
      Map<UUID, Integer> wanted,
      @Nullable Integer guests) {
    requireSeller(user, storeId);
    var group = lockGroup(orderId, storeId);
    var main = group.getFirst();
    var order = bills.inGroup(orderId, main.id());
    var content = content("sale", planId, wanted, guests);
    if (alreadySent(saleId, orderId, content)) {
      return service.view(order);
    }
    order.requireOpen();
    if (order.kind() != OrderKind.DINE_IN) {
      throw BusinessException.conflict("NOT_AT_TABLE", "Vé buffet chỉ bán tại bàn");
    }
    var buffet = book.forTable(main);
    boolean first = buffet.version() == null || !buffet.running();
    if (first && !settings.at(storeId).on(Setting.SHOW_BUFFET)) {
      throw BusinessException.conflict("BUFFET_OFF", "Cửa hàng này không bán vé buffet");
    }
    if (first && guests == null) {
      throw BusinessException.invalid("GUESTS_REQUIRED", "Hãy ghi số khách của bàn");
    }
    if (!first && !buffet.planId().equals(planId)) {
      throw BusinessException.conflict(
          "OTHER_TICKETS",
          "Bàn đang ăn %s, muốn loại khác thì đổi vé cho cả bàn".formatted(buffet.planName()));
    }
    var before = main.guests();
    if (!first && guests != null && before != null && guests < before) {
      throw BusinessException.conflict(
          "REASON_REQUIRED",
          "Bàn đang có %d khách, bớt khách thì ghi ở Số khách".formatted(before));
    }
    var ids = List.copyOf(new TreeMap<>(wanted).keySet());
    var tickets = menu.tickets(storeId, planId, ids);
    long total = put(user, order, saleId, content, planId, tickets, wanted);
    if (guests != null) {
      main.seat(guests);
    }
    if (first) {
      int seated = guests == null ? 0 : guests;
      buffet.start(
          planId, tickets, before == null ? seated : Math.max(before, seated), user.userId());
    } else {
      buffet.soldBy(user.userId());
      if (guests != null) {
        buffet.seat(guests);
      }
    }
    book.save(buffet);
    audit.record(
        user.userId(),
        "BUFFET_SOLD",
        Map.of(
            "orderId",
            orderId,
            "table",
            main.label(),
            "name",
            tickets.plan(),
            "lines",
            sold(tickets, wanted),
            "guests",
            main.guests() == null ? 0 : main.guests(),
            "total",
            total));
    return service.view(order);
  }

  /** Thay mọi vé của bàn sang loại khác. Tổng tiền vé không được giảm (quy tắc 8). */
  @Transactional
  public OrderView change(
      CurrentUser user,
      UUID storeId,
      UUID orderId,
      UUID changeId,
      UUID planId,
      Map<UUID, Integer> wanted) {
    requireSeller(user, storeId);
    var group = lockGroup(orderId, storeId);
    var main = group.getFirst();
    var order = bills.inGroup(orderId, main.id());
    var content = content("change", planId, wanted, null);
    if (alreadySent(changeId, orderId, content)) {
      return service.view(order);
    }
    order.requireOpen();
    var buffet = book.running(main.id()).orElseThrow(BuffetService::noBuffet);
    if (buffet.planId().equals(planId)) {
      throw BusinessException.conflict("SAME_TICKETS", "Bàn đang ăn đúng loại vé này");
    }
    var old = lines.tickets(main.id());
    requireReplaceable(order, old);
    var ids = List.copyOf(new TreeMap<>(wanted).keySet());
    var tickets = menu.tickets(storeId, planId, ids);
    long paid = old.stream().mapToLong(OrderLine::amount).sum();
    long now =
        tickets.quotes().stream()
            .mapToLong(q -> Math.multiplyExact(q.unitPrice(), wanted.getOrDefault(q.itemId(), 0)))
            .sum();
    if (now < paid) {
      throw BusinessException.conflict(
          "TICKETS_CHEAPER", "Tiền vé mới thấp hơn vé đang có. Muốn bớt thì xin hủy vé");
    }
    var from = buffet.planName();
    for (var line : old) {
      var status = line.status();
      line.replace();
      events.save(
          new OrderEvent(
              Kind.LINE_STATUS, user.userId(), orderId, line.id(), status, LineStatus.VOIDED));
    }
    put(user, order, changeId, content, planId, tickets, wanted);
    buffet.change(planId, tickets, user.userId());
    book.save(buffet);
    audit.record(
        user.userId(),
        "BUFFET_CHANGED",
        Map.of(
            "orderId",
            orderId,
            "table",
            main.label(),
            "from",
            from,
            "to",
            tickets.plan(),
            "lines",
            sold(tickets, wanted),
            "total",
            now));
    return service.view(order);
  }

  @Transactional
  public OrderView extend(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, int minutes, String reason) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.BUFFET_EXTEND);
    stores.requireAccess(user, storeId);
    var main = lockGroup(orderId, storeId).getFirst();
    var order = bills.inGroup(orderId, main.id());
    var known = extensions.findById(id);
    if (known.isPresent()) {
      if (known.get().sameAs(minutes, reason, user.userId())) {
        return service.view(order);
      }
      throw reused();
    }
    order.requireOpen();
    var buffet = book.running(main.id()).orElseThrow(BuffetService::noBuffet);
    buffet.extend(minutes, Instant.now());
    book.save(buffet);
    extensions.saveAndFlush(new BuffetExtension(id, main.id(), minutes, reason, user.userId()));
    audit.record(
        user.userId(),
        "BUFFET_EXTENDED",
        Map.of(
            "orderId", main.id(),
            "table", main.label(),
            "name", buffet.planName(),
            "minutes", minutes,
            "reason", reason));
    return service.view(order);
  }

  private void requireSeller(CurrentUser user, UUID storeId) {
    user.require(OrderService.ORDER_TAKERS);
    user.requireRight(Right.ORDER);
    stores.requireAccess(user, storeId);
  }

  private List<SalesOrder> lockGroup(UUID orderId, UUID storeId) {
    return bills.lockGroup(
        orders.findMainId(orderId, storeId).orElseThrow(BusinessException::notFound));
  }

  private boolean alreadySent(UUID id, UUID orderId, String content) {
    var sent = rounds.findById(id).orElse(null);
    if (sent == null) {
      return false;
    }
    if (sent.orderId().equals(orderId) && sent.content().equals(content)) {
      return true;
    }
    throw reused();
  }

  /** Ghi vé thành một lượt gọi. Vé không qua bếp và không trừ kho nên không báo ai. */
  private long put(
      CurrentUser user,
      SalesOrder order,
      UUID id,
      String content,
      UUID planId,
      MenuQuotes.Tickets tickets,
      Map<UUID, Integer> wanted) {
    rounds.saveAndFlush(new OrderRound(id, order.id(), content, user.userId()));
    long total = 0;
    int position = 0;
    for (var quote : tickets.quotes()) {
      var line =
          new OrderLine(order, id, position++, quote, wanted.getOrDefault(quote.itemId(), 0), null);
      line.asTicket(planId);
      lines.save(line);
      total = Math.addExact(total, line.amount());
    }
    lines.flush();
    pricing.reprice(order);
    events.save(new OrderEvent(Kind.ROUND_SENT, user.userId(), order.id(), null, null, id));
    return total;
  }

  private void requireReplaceable(SalesOrder order, List<OrderLine> old) {
    if (!old.stream().allMatch(l -> l.orderId().equals(order.id()))) {
      throw BusinessException.conflict(
          "TICKETS_SPLIT", "Vé đang nằm ở nhiều bill, hãy dồn về một bill rồi đổi");
    }
    if (cancelRequests.findAllByOrderIdAndStatus(order.id(), ApprovalStatus.PENDING).stream()
        .anyMatch(r -> old.stream().anyMatch(l -> l.id().equals(r.lineId())))) {
      throw BusinessException.conflict("CANCEL_PENDING", "Có vé đang chờ duyệt hủy");
    }
    if (old.stream()
        .anyMatch(l ->
            l.giftId() != null
                || discounts.existsByLineIdAndStatus(l.id(), DiscountStatus.PENDING))) {
      throw BusinessException.conflict(
          "DISCOUNT_EXISTS", "Có vé đang được tặng, hãy bỏ tặng rồi đổi");
    }
  }

  private static List<SoldTicket> sold(MenuQuotes.Tickets tickets, Map<UUID, Integer> wanted) {
    return tickets.quotes().stream()
        .map(q -> new SoldTicket(q.name(), wanted.getOrDefault(q.itemId(), 0)))
        .toList();
  }

  private static String content(
      String kind, UUID planId, Map<UUID, Integer> wanted, @Nullable Integer guests) {
    return Sha256.hex(kind + " " + planId + " " + new TreeMap<>(wanted) + " " + guests);
  }

  private static BusinessException noBuffet() {
    return BusinessException.conflict("NO_TICKETS", "Bàn này chưa có vé buffet");
  }

  private static BusinessException reused() {
    return BusinessException.conflict("SALE_REUSED", "Lần gửi này đã dùng cho nội dung khác");
  }
}
