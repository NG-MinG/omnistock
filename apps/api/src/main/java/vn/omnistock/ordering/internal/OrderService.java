package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.OrderLineRepository.SoldName;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Gọi món, bếp, tạm tính. Quy tắc và quyền: docs/specs/DIN-1. */
@Service
@RequiredArgsConstructor
class OrderService {
  static final Role[] ORDER_TAKERS = {Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER};
  private static final List<LineStatus> IN_KITCHEN =
      List.of(LineStatus.SENT, LineStatus.PREPARING, LineStatus.READY);
  private static final int MAX_ORDERS_LISTED = 1000;

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final CancelRequestRepository cancelRequests;
  private final WarrantyRepository warranties;
  private final OrderDiscountRepository discounts;
  private final OrderPricing pricing;
  private final OrderEventRepository events;
  private final OrderBook book;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final MenuDirectory menu;
  private final Settings settings;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public OrderView order(CurrentUser user, UUID storeId, UUID orderId) {
    user.require(ORDER_TAKERS);
    stores.requireAccess(user, storeId);
    return view(
        orders.findByIdAndStoreId(orderId, storeId).orElseThrow(BusinessException::notFound));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<OrderListEntry> ordersOn(CurrentUser user, UUID storeId, LocalDate day) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    stores.requireAccess(user, storeId);
    return entries(
        orders.findAllByStoreIdAndBusinessDateOrderByOpenedAtDescIdDesc(
            storeId, day, Limit.of(MAX_ORDERS_LISTED)));
  }

  /** Đơn có bán món này; {@code wanted} là serial, mã vạch hoặc tên. Quy tắc: docs/specs/ORD-8. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public FoundOrders ordersWith(CurrentUser user, UUID storeId, String wanted, Period period) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    stores.requireAccess(user, storeId);
    var bySerial = ordersWithSerial(storeId, Warranty.normalized(wanted));
    if (!bySerial.orders().isEmpty()) {
      return bySerial;
    }
    var item = menu.itemWithBarcode(wanted.strip());
    var name = new NameSearch(wanted);
    var sold =
        lines.soldNames(storeId, period.from(), period.to()).stream()
            .filter(
                s -> item.map(id -> id.equals(s.itemId())).orElseGet(() -> name.matches(s.name())))
            .toList();
    var itemIds = sold.stream().map(SoldName::itemId).collect(Collectors.toSet());
    var names = sold.stream().map(SoldName::name).collect(Collectors.toSet());
    var found =
        orders.findSelling(
            storeId, period.from(), period.to(), itemIds, names, Limit.of(FoundOrders.MOST + 1));
    var listed = found.stream().limit(FoundOrders.MOST).toList();
    var matched =
        lines.matched(listed.stream().map(SalesOrder::id).toList(), itemIds, names).stream()
            .collect(Collectors.groupingBy(OrderLineRepository.Matched::orderId));
    return new FoundOrders(
        entries(listed).stream()
            .map(o ->
                new FoundOrders.Found(
                    o,
                    matched.getOrDefault(o.id(), List.of()).stream()
                        .map(m -> new FoundOrders.MatchedItem(m.name(), m.quantity(), null))
                        .toList()))
            .toList(),
        found.size() > FoundOrders.MOST);
  }

  /** Không giới hạn ngày: bảo hành dài hơn khoảng tìm. */
  private FoundOrders ordersWithSerial(UUID storeId, String serial) {
    var recorded = warranties.findAllByStoreIdAndSerialAndVoidedAtIsNull(storeId, serial);
    if (recorded.isEmpty()) {
      return new FoundOrders(List.of(), false);
    }
    var orderIds = recorded.stream().map(Warranty::orderId).distinct().toList();
    var itemIds = recorded.stream().map(Warranty::itemId).toList();
    var sold =
        lines.findAllByOrderIdInOrderBySentAtAscPositionAscIdAsc(orderIds).stream()
            .filter(l -> l.charged() && itemIds.contains(l.itemId()))
            .collect(Collectors.toMap(OrderLine::orderId, OrderLine::name, (a, b) -> a));
    return new FoundOrders(
        entries(orders.findAllById(orderIds)).stream()
            .map(o ->
                new FoundOrders.Found(
                    o,
                    List.of(new FoundOrders.MatchedItem(sold.getOrDefault(o.id(), ""), 1, serial))))
            .toList(),
        false);
  }

  /** Mọi đơn chưa đóng, kể cả của ngày trước, để không đơn nào bị quên. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<OrderListEntry> openOrders(CurrentUser user, UUID storeId) {
    user.require(ORDER_TAKERS);
    stores.requireAccess(user, storeId);
    return entries(
        orders.findAllByStoreIdAndStatusOrderByOpenedAtAscIdAsc(
            storeId, OrderStatus.OPEN, Limit.of(MAX_ORDERS_LISTED)));
  }

  /** Các chuyến đã giao của một báo giá, mới nhất trước. Nơi gọi đã kiểm quyền. */
  List<OrderListEntry> ofQuote(UUID quoteId) {
    return entries(orders.findAllByQuoteIdOrderByOpenedAtDescIdDesc(quoteId));
  }

  private List<OrderListEntry> entries(List<SalesOrder> found) {
    var ids = found.stream().map(SalesOrder::id).toList();
    var totals =
        lines.totals(ids).stream()
            .collect(Collectors.toMap(OrderLineRepository.Totals::orderId, Function.identity()));
    var pending =
        cancelRequests.pendingCounts(ids).stream()
            .collect(
                Collectors.toMap(
                    CancelRequestRepository.PendingCount::orderId,
                    CancelRequestRepository.PendingCount::count));
    var names = staff.displayNames(found.stream().map(SalesOrder::openedBy).distinct().toList());
    return found.stream()
        .map(o -> {
          var t = totals.getOrDefault(o.id(), new OrderLineRepository.Totals(o.id(), 0, 0, 0, 0));
          long total = o.total(t.gross());
          return new OrderListEntry(
              o.id(),
              o.number(),
              o.kind(),
              o.channel(),
              o.channelCode(),
              o.title(),
              o.status(),
              o.businessDate(),
              o.openedAt(),
              o.closedAt(),
              names.getOrDefault(o.openedBy(), ""),
              t.items(),
              t.waiting(),
              t.ready(),
              pending.getOrDefault(o.id(), 0L),
              o.billPrintedAt() != null,
              o.awaitingReturn(),
              total,
              o.discount(),
              o.paid(),
              o.refunded(),
              total - o.held());
        })
        .toList();
  }

  /** Gửi bếp một lượt. Gửi lại cùng ID và nội dung thì trả đơn hiện có, không thêm món. */
  @Transactional
  public OrderView sendRound(
      CurrentUser user, UUID storeId, UUID orderId, UUID roundId, List<RoundLine> wanted) {
    user.require(ORDER_TAKERS);
    user.requireRight(Right.ORDER);
    stores.requireAccess(user, storeId);
    book.sendRound(user.userId(), storeId, orderId, roundId, wanted);
    return view(orders.findById(orderId).orElseThrow(BusinessException::notFound));
  }

  /** Bấm lại trạng thái đang có thì không đổi gì. Chỉ đi tới. */
  @Transactional
  public void changeLineStatus(CurrentUser user, UUID storeId, UUID lineId, LineStatus next) {
    requireMayMark(user, next);
    stores.requireAccess(user, storeId);
    var orderId = lines.findOrderId(lineId, storeId).orElseThrow(BusinessException::notFound);
    var order = orders.lock(orderId).orElseThrow(BusinessException::notFound);
    var line = lines.findLocked(lineId, orderId);
    var from = line.status();
    if (from == next) {
      return;
    }
    order.requireOpen();
    if (!from.canMoveTo(next)) {
      throw BusinessException.conflict(
          "LINE_CHANGED",
          from == LineStatus.VOIDED
              ? line.name() + " đã được hủy"
              : line.name() + " đã qua bước này");
    }
    if (next == LineStatus.SERVED && order.kind() != OrderKind.DINE_IN) {
      book.requirePaid(order);
    }
    mark(user, line, next);
  }

  /**
   * Bấm cho cả phiếu: món người khác vừa làm trước hoặc đã hủy thì bỏ qua, các món còn lại vẫn đổi.
   */
  @Transactional
  public void changeLineStatuses(
      CurrentUser user, UUID storeId, UUID orderId, Set<UUID> lineIds, LineStatus next) {
    requireMayMark(user, next);
    var order = lockOrder(user, storeId, orderId);
    var wanted =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
            .filter(l -> lineIds.contains(l.id()))
            .toList();
    if (wanted.size() < lineIds.size()) {
      throw BusinessException.notFound();
    }
    var left = wanted.stream().filter(l -> l.status().canMoveTo(next)).toList();
    if (left.isEmpty()) {
      return;
    }
    order.requireOpen();
    if (next == LineStatus.SERVED && order.kind() != OrderKind.DINE_IN) {
      book.requirePaid(order);
    }
    left.forEach(l -> mark(user, l, next));
  }

  private static void requireMayMark(CurrentUser user, LineStatus next) {
    if (next == LineStatus.SERVED) {
      user.require(ORDER_TAKERS);
      user.requireRight(Right.SERVED);
    } else {
      user.require(Role.OWNER, Role.MANAGER, Role.KITCHEN);
      user.requireRight(Right.COOK);
    }
  }

  private void mark(CurrentUser user, OrderLine line, LineStatus next) {
    var from = line.status();
    line.moveTo(next);
    events.save(
        new OrderEvent(Kind.LINE_STATUS, user.userId(), line.orderId(), line.id(), from, next));
  }

  /**
   * Bếp bấm nhầm "Nấu xong". {@code readyAt} chỉ đúng lần báo xong cần hoàn tác: lệnh cũ tới muộn
   * không được kéo lùi lần báo xong sau đó.
   */
  @Transactional
  public void undoReady(CurrentUser user, UUID storeId, UUID lineId, Instant readyAt) {
    user.require(Role.OWNER, Role.MANAGER, Role.KITCHEN);
    user.requireRight(Right.COOK);
    stores.requireAccess(user, storeId);
    var orderId = lines.findOrderId(lineId, storeId).orElseThrow(BusinessException::notFound);
    var order = orders.lock(orderId).orElseThrow(BusinessException::notFound);
    var line = lines.findLocked(lineId, orderId);
    if (line.status() == LineStatus.PREPARING) {
      return;
    }
    order.requireOpen();
    if (line.status() != LineStatus.READY) {
      throw BusinessException.conflict(
          "LINE_CHANGED",
          line.name() + (line.status() == LineStatus.VOIDED ? " đã được hủy" : " đã được mang ra"));
    }
    var window = settings.at(storeId).time(Setting.KITCHEN_UNDO);
    if (line.canUndoReady(window) && !readyAt.equals(line.readyAt())) {
      throw BusinessException.conflict("LINE_CHANGED", line.name() + " vừa được báo xong lại");
    }
    if (!line.canUndoReady(window)) {
      throw BusinessException.conflict(
          "UNDO_EXPIRED",
          line.name() + " đã báo xong quá " + window.toMinutes() + " phút, không hoàn tác được");
    }
    line.undoReady();
    events.save(
        new OrderEvent(
            Kind.LINE_STATUS,
            user.userId(),
            orderId,
            lineId,
            LineStatus.READY,
            LineStatus.PREPARING));
  }

  /** Bỏ phụ thu bàn của một bill. Bill không có phụ thu thì không đổi gì. */
  @Transactional
  public OrderView waiveSurcharge(CurrentUser user, UUID storeId, UUID orderId, String reason) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.SURCHARGE);
    var order = lockOrder(user, storeId, orderId);
    if (order.surcharge() == 0) {
      return view(order);
    }
    order.requireOpen();
    long amount = order.surcharge();
    order.waiveSurcharge();
    if (pricing.reprice(order) < order.held()) {
      throw BusinessException.conflict(
          "REFUND_FIRST", "Khách đã trả khoản phụ thu này, phải hoàn tiền trước");
    }
    audit.record(
        user.userId(),
        "SURCHARGE_WAIVED",
        Map.of("orderId", orderId, "amount", amount, "reason", reason));
    return view(order);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<KitchenLine> kitchen(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.KITCHEN);
    stores.requireAccess(user, storeId);
    var cooking =
        lines.findAllByStoreIdAndGoodsFalseAndStatusInOrderBySentAtAscPositionAscIdAsc(
            storeId, IN_KITCHEN);
    var labels =
        orders.findAllById(cooking.stream().map(OrderLine::orderId).distinct().toList()).stream()
            .collect(Collectors.toMap(SalesOrder::id, SalesOrder::label));
    var pending =
        cancelRequests
            .findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(storeId, ApprovalStatus.PENDING)
            .stream()
            .collect(Collectors.toMap(CancelRequest::lineId, CancelRequest::id));
    var window = settings.at(storeId).time(Setting.KITCHEN_UNDO);
    return cooking.stream()
        .map(l -> l.kitchenView(labels.getOrDefault(l.orderId(), ""), pending.get(l.id()), window))
        .toList();
  }

  private SalesOrder lockOrder(CurrentUser user, UUID storeId, UUID orderId) {
    stores.requireAccess(user, storeId);
    return orders
        .lock(orderId)
        .filter(o -> o.storeId().equals(storeId))
        .orElseThrow(BusinessException::notFound);
  }

  private Map<UUID, OrderView.PendingCancel> pendingCancels(SalesOrder order, List<OrderLine> all) {
    var waiting =
        cancelRequests.findAllByOrderIdAndStatus(order.id(), ApprovalStatus.PENDING).stream()
            .filter(r -> r.appliedAt() == null)
            .toList();
    if (waiting.isEmpty()) {
      return Map.of();
    }
    var late = LateCancel.of(settings.at(order.storeId()));
    Map<UUID, OrderLine> byId =
        all.stream().collect(Collectors.toMap(OrderLine::id, Function.identity()));
    return waiting.stream()
        .collect(
            Collectors.toMap(
                CancelRequest::lineId,
                r -> r.view(late.from(order, byId.get(r.lineId()), r.requestedAt()))));
  }

  OrderView view(SalesOrder order) {
    var all = lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(order.id());
    var pending = pendingCancels(order, all);
    var origins =
        lines.origins(order.id(), order.label()).stream()
            .collect(
                Collectors.toMap(
                    OrderLineRepository.Origin::lineId, OrderLineRepository.Origin::label));
    long gross = all.stream().filter(OrderLine::charged).mapToLong(OrderLine::amount).sum();
    long total = order.total(gross);
    return new OrderView(
        order.id(),
        order.number(),
        order.kind(),
        order.channel(),
        order.channelCode(),
        order.channelOrderedAt(),
        order.title(),
        order.status(),
        order.businessDate(),
        order.openedAt(),
        gross,
        order.servicePercent(),
        order.serviceFee(),
        order.tableCharge(),
        order.timeCharge(),
        total,
        order.paid(),
        order.refunded(),
        total - order.held(),
        order.billPrints(),
        order.priceGroupId(),
        order.priceGroupName(),
        order.quoteId(),
        order.mergedInto(),
        order.awaitingReturn(),
        order.open() ? bills(order.groupId()) : List.of(),
        discountViews(order, all),
        all.stream().map(l -> l.view(pending.get(l.id()), origins.get(l.id()))).toList());
  }

  private List<OrderView.BillView> bills(UUID mainId) {
    var open = orders.findOpenGroups(List.of(mainId));
    var charges = pricing.chargesOf(open.stream().map(SalesOrder::id).toList());
    return open.stream()
        .map(o -> {
          var charged = charges.get(o.id());
          long total = o.total(charged == null ? 0 : charged.gross());
          return new OrderView.BillView(o.id(), o.title(), o.main(), total, total - o.held());
        })
        .toList();
  }

  private List<OrderView.DiscountView> discountViews(SalesOrder order, List<OrderLine> all) {
    var current = discounts.findCurrent(order.id());
    if (current.isEmpty()) {
      return List.of();
    }
    var charges = pricing.charges(order.id());
    var wholes = current.stream().filter(d -> d.lineId() == null && !d.pending()).toList();
    return current.stream()
        .map(d ->
            d.view(
                d.lineId() == null
                    ? charges.off(d, wholes)
                    : all.stream()
                        .filter(OrderLine::charged)
                        .filter(l ->
                            d.pending() ? l.id().equals(d.lineId()) : d.id().equals(l.giftId()))
                        .mapToLong(OrderLine::amount)
                        .sum()))
        .toList();
  }
}
