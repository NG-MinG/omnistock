package vn.omnistock.ordering.internal;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.internal.OrderLineRepository.SoldName;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Đơn đang mở, tìm đơn, thêm hàng vào đơn. Quy tắc và quyền: docs/specs/ORD-2. */
@Service
@RequiredArgsConstructor
class OrderService {
  static final Role[] ORDER_TAKERS = {Role.OWNER, Role.MANAGER, Role.CASHIER, Role.SELLER};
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

  /**
   * Đơn có bán mặt hàng này; {@code wanted} là serial, mã vạch hoặc tên. Quy tắc: docs/specs/ORD-8.
   */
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
          var t = totals.getOrDefault(o.id(), new OrderLineRepository.Totals(o.id(), 0, 0));
          long total = o.total(t.gross());
          return new OrderListEntry(
              o.id(),
              o.number(),
              o.kind(),
              o.channel(),
              o.channelCode(),
              o.label(),
              o.status(),
              o.businessDate(),
              o.openedAt(),
              o.closedAt(),
              names.getOrDefault(o.openedBy(), ""),
              t.items(),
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

  /** Thêm một lượt hàng. Gửi lại cùng ID và nội dung thì trả đơn hiện có, không thêm mặt hàng. */
  @Transactional
  public OrderView sendRound(
      CurrentUser user, UUID storeId, UUID orderId, UUID roundId, List<RoundLine> wanted) {
    user.require(ORDER_TAKERS);
    user.requireRight(Right.ORDER);
    stores.requireAccess(user, storeId);
    book.sendRound(user.userId(), storeId, orderId, roundId, wanted);
    return view(orders.findById(orderId).orElseThrow(BusinessException::notFound));
  }

  /** Bỏ phí giao của một đơn. Đơn không có phí thì không đổi gì. */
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
          "REFUND_FIRST", "Khách đã trả khoản phí này, phải hoàn tiền trước");
    }
    audit.record(
        user.userId(),
        "SURCHARGE_WAIVED",
        Map.of("orderId", orderId, "amount", amount, "reason", reason));
    return view(order);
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
    long gross = all.stream().filter(OrderLine::charged).mapToLong(OrderLine::amount).sum();
    long total = order.total(gross);
    return new OrderView(
        order.id(),
        order.number(),
        order.kind(),
        order.channel(),
        order.channelCode(),
        order.channelOrderedAt(),
        order.label(),
        order.status(),
        order.businessDate(),
        order.openedAt(),
        gross,
        order.surchargeDue(),
        total,
        order.paid(),
        order.refunded(),
        total - order.held(),
        order.billPrints(),
        order.priceGroupId(),
        order.priceGroupName(),
        order.quoteId(),
        order.awaitingReturn(),
        discountViews(order, all),
        all.stream().map(l -> l.view(pending.get(l.id()))).toList());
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
