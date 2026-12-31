package vn.omnistock.ordering.internal;

import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.IntFunction;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.GroupPriceOften;
import vn.omnistock.ordering.ItemsSold;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.OrderRefunded;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.OrderLineRepository.GroupSales;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StaffDirectory;

/** Phần đơn hàng mà thu tiền và trang bán hàng dùng tới. */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class OrderBook implements Orders {
  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final CancelRequestRepository cancelRequests;
  private final Settings settings;
  private final OrderEventRepository events;
  private final OrderRoundRepository rounds;
  private final OrderDiscountRepository discounts;
  private final SalesRefundRepository salesRefunds;
  private final OrderReturnRepository returns;
  private final OrderPricing pricing;
  private final OrderOpening opening;
  private final MenuQuotes menu;
  private final StaffDirectory staff;
  private final SetupProgress progress;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  /** Khách rời cửa hàng là không gọi lại được, nên thu đủ rồi mới giao. */
  private void requirePaid(SalesOrder order) {
    order.requireOpen();
    if (order.total(lines.gross(order.id())) > order.held()) {
      throw BusinessException.conflict("NOT_FULLY_PAID", "Chưa thu đủ tiền, chưa giao được");
    }
  }

  private void serve(CurrentUser user, OrderLine line) {
    if (line.status() == LineStatus.READY) {
      line.serve();
      events.save(
          new OrderEvent(
              Kind.LINE_STATUS,
              user.userId(),
              line.orderId(),
              line.id(),
              LineStatus.READY,
              LineStatus.SERVED));
    }
  }

  void close(CurrentUser user, SalesOrder order) {
    order.requireOpen();
    var orderId = order.id();
    if (cancelRequests.existsByOrderIdAndStatusAndAppliedAtIsNull(
        orderId, ApprovalStatus.PENDING)) {
      throw BusinessException.conflict("CANCEL_PENDING", "Còn yêu cầu hủy hàng chưa ai duyệt");
    }
    if (discounts.existsByOrderIdAndStatus(orderId, DiscountStatus.PENDING)) {
      throw BusinessException.conflict("DISCOUNT_PENDING", "Còn khoản giảm giá chưa ai duyệt");
    }
    var charged =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
            .filter(OrderLine::charged)
            .toList();
    long gross = charged.stream().mapToLong(OrderLine::amount).sum();
    long due = order.total(gross) - order.held();
    if (due != 0) {
      throw due > 0
          ? BusinessException.conflict("NOT_FULLY_PAID", "Chưa thu đủ tiền")
          : BusinessException.conflict("REFUND_FIRST", "Đã thu dư, phải hoàn tiền cho khách trước");
    }
    var result = charged.isEmpty() ? OrderStatus.CANCELLED : OrderStatus.COMPLETED;
    order.close(result);
    events.save(
        new OrderEvent(Kind.CLOSED, user.userId(), orderId, null, OrderStatus.OPEN, result));
    if (result == OrderStatus.COMPLETED) {
      progress.reached(SetupProgress.Step.SOLD);
    }
    publisher.publishEvent(
        new OrderClosed(
            order.storeId(),
            orderId,
            user.userId(),
            result == OrderStatus.COMPLETED,
            gross - order.discount(),
            pricing.paidItems(order, charged),
            benefits(orderId)));
    if (result == OrderStatus.COMPLETED && order.priceGroupName() != null) {
      watchGroupPrice(user, order);
    }
  }

  /** Khách sỉ ít khi mua nhiều bill một ngày; bill dày thì có thể tên họ bị dùng cho khách lẻ. */
  private void watchGroupPrice(CurrentUser user, SalesOrder order) {
    var customerId = order.buyerId();
    if (customerId == null || order.quoteId() != null) {
      return;
    }
    var owners =
        staff.workingAt(order.storeId()).stream()
            .filter(c -> c.role() == Role.OWNER)
            .map(StaffDirectory.Colleague::userId)
            .collect(Collectors.toSet());
    var today =
        lines.groupPricedOn(order.storeId(), customerId, order.businessDate()).stream()
            .filter(s -> !owners.contains(s.openedBy()))
            .toList();
    int bills = Math.toIntExact(today.stream().mapToLong(GroupSales::orders).sum());
    if (owners.contains(order.openedBy())
        || bills < settings.at(order.storeId()).count(Setting.ALERT_GROUP_PRICE_BILLS)) {
      return;
    }
    // Dòng nhật ký giữ khóa của cả cửa hàng, nên hai bill cùng lúc không tạo hai cảnh báo.
    audit.record(
        user.userId(),
        "GROUP_PRICE_OFTEN",
        Map.of("customerId", customerId, "storeId", order.storeId(), "bills", bills));
    publisher.publishEvent(
        new GroupPriceOften(
            order.storeId(),
            customerId,
            bills,
            today.stream().mapToLong(GroupSales::saved).sum(),
            today.stream().map(GroupSales::openedBy).toList()));
  }

  private List<OrderClosed.Benefit> benefits(UUID orderId) {
    var wholes = pricing.wholes(orderId);
    if (wholes.stream().noneMatch(OrderDiscount::benefit)) {
      return List.of();
    }
    var charges = pricing.charges(orderId);
    return wholes.stream()
        .filter(OrderDiscount::benefit)
        .map(d -> new OrderClosed.Benefit(d.id(), charges.off(d, wholes)))
        .toList();
  }

  @Override
  public void openWeb(CurrentUser user, WebSale sale) {
    var kind = sale.delivery() ? OrderKind.DELIVERY : OrderKind.TAKEAWAY;
    opening.open(
        user,
        sale.storeId(),
        sale.id(),
        kind,
        new SalesOrder.Source(sale.channel(), null),
        sale.guest());
    lock(sale.id()).addSurcharge(sale.deliveryFee());
    var promises = sale.unitPrices().stream().map(p -> new Promise(p, null)).toList();
    send(user.userId(), sale.storeId(), sale.id(), sale.id(), sale.lines(), promises::get);
  }

  /** Thêm một lượt hàng. Gửi lại cùng ID và nội dung thì không thêm gì. */
  void sendRound(UUID senderId, UUID storeId, UUID orderId, UUID roundId, List<RoundLine> wanted) {
    send(senderId, storeId, orderId, roundId, wanted, i -> null);
  }

  /** Giá đã hứa cho một dòng; {@code quoteLineId} trống nếu không phải từ báo giá. */
  record Promise(long price, @Nullable UUID quoteLineId) {}

  /** Một chuyến của báo giá. Dòng không có trong {@code promises} theo giá lúc này. */
  void sendQuotedRound(
      UUID senderId,
      UUID storeId,
      UUID orderId,
      List<RoundLine> wanted,
      Map<UUID, Promise> promises) {
    send(senderId, storeId, orderId, orderId, wanted, i -> promises.get(wanted.get(i).itemId()));
  }

  /** {@code agreed}: giá đã hứa theo vị trí mặt hàng; trả null là theo danh sách hàng. */
  private void send(
      UUID senderId,
      UUID storeId,
      UUID orderId,
      UUID roundId,
      List<RoundLine> wanted,
      IntFunction<@Nullable Promise> agreed) {
    var order = lock(orderId);
    if (!order.storeId().equals(storeId)) {
      throw BusinessException.notFound();
    }
    var content = Sha256.hex(wanted.toString());
    var sent = rounds.findById(roundId);
    if (sent.isPresent()) {
      if (sent.get().orderId().equals(orderId) && sent.get().content().equals(content)) {
        return;
      }
      throw BusinessException.conflict("ROUND_REUSED", "Lượt gọi này đã gửi với nội dung khác");
    }
    order.requireOpen();
    var current =
        menu.quote(
            storeId,
            order.channel(),
            wanted.stream()
                .map(l ->
                    new MenuQuotes.Choice(l.itemId(), l.optionIds(), l.quantity(), l.measured()))
                .toList(),
            order.priceGroupId());
    var quotes =
        IntStream.range(0, wanted.size())
            .mapToObj(i -> {
              var promise = agreed.apply(i);
              return promise == null ? current.get(i) : current.get(i).at(promise.price());
            })
            .toList();
    quotes.stream()
        .map(MenuQuotes.Quote::groupPrice)
        .filter(Objects::nonNull)
        .findFirst()
        .ifPresent(p -> order.pricedFor(p.group()));
    // Bảng dòng mặt hàng có khóa ngoại tới lượt gọi nên lượt phải xuống database trước.
    rounds.saveAndFlush(new OrderRound(roundId, orderId, content, senderId));
    for (int i = 0; i < wanted.size(); i++) {
      var line = wanted.get(i);
      var promise = agreed.apply(i);
      var sold = new OrderLine(order, roundId, i, quotes.get(i), line.quantity(), line.note());
      sold.deliver(promise == null ? null : promise.quoteLineId());
      lines.save(sold);
    }
    pricing.reprice(order);
    events.save(new OrderEvent(Kind.ROUND_SENT, senderId, orderId, null, null, roundId));
    publisher.publishEvent(
        new ItemsSold(
            storeId,
            roundId,
            senderId,
            IntStream.range(0, wanted.size())
                .mapToObj(i -> {
                  var line = wanted.get(i);
                  return new ItemsSold.Line(
                      i,
                      line.itemId(),
                      line.optionIds(),
                      quotes.get(i).parts().stream()
                          .map(p -> new ItemsSold.Part(p.itemId(), p.quantity()))
                          .toList(),
                      line.quantity(),
                      line.measured());
                })
                .toList()));
  }

  @Override
  public Map<UUID, Long> openDues(Collection<UUID> orderIds) {
    var open = orders.findAllById(orderIds).stream().filter(SalesOrder::open).toList();
    var gross =
        lines.totals(open.stream().map(SalesOrder::id).toList()).stream()
            .collect(
                Collectors.toMap(
                    OrderLineRepository.Totals::orderId, OrderLineRepository.Totals::gross));
    return open.stream()
        .collect(
            Collectors.toMap(
                SalesOrder::id, o -> o.total(gross.getOrDefault(o.id(), 0L)) - o.held()));
  }

  @Override
  public Map<UUID, String> labels(Collection<UUID> orderIds) {
    return orders.findAllById(orderIds).stream()
        .collect(Collectors.toMap(SalesOrder::id, SalesOrder::label));
  }

  @Override
  public Map<UUID, UUID> stores(Collection<UUID> orderIds) {
    return orders.findAllById(orderIds).stream()
        .collect(Collectors.toMap(SalesOrder::id, SalesOrder::storeId));
  }

  @Override
  public Map<UUID, String> sites(Collection<UUID> orderIds) {
    return orders.findSites(orderIds).stream()
        .collect(
            Collectors.toMap(
                SalesOrderRepository.OrderSite::orderId, SalesOrderRepository.OrderSite::site));
  }

  @Override
  public Map<UUID, SalesChannel> channels(Collection<UUID> orderIds) {
    return orders.findAllById(orderIds).stream()
        .collect(Collectors.toMap(SalesOrder::id, SalesOrder::channel));
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, Sale> sales(Collection<UUID> orderIds) {
    if (orderIds.isEmpty()) {
      return Map.of();
    }
    var charges = pricing.chargesOf(orderIds);
    return orders.findAllById(orderIds).stream()
        .collect(
            Collectors.toMap(
                SalesOrder::id,
                o -> {
                  var charged = charges.get(o.id());
                  return sale(o, charged == null ? 0 : charged.gross());
                }));
  }

  @Override
  public Sale lockSale(UUID storeId, UUID orderId) {
    var order = lock(orderId);
    if (!order.storeId().equals(storeId)) {
      throw BusinessException.notFound();
    }
    return sale(order, lines.gross(orderId));
  }

  private static Sale sale(SalesOrder order, long gross) {
    return new Sale(
        order.id(),
        order.label(),
        order.number(),
        order.businessDate(),
        switch (order.status()) {
          case OPEN -> SaleState.OPEN;
          case COMPLETED -> SaleState.COMPLETED;
          case CANCELLED -> SaleState.GONE;
        },
        order.closedAt(),
        order.total(gross),
        order.held());
  }

  @Override
  @Transactional(readOnly = true)
  public List<Sold> soldBetween(UUID storeId, Period period) {
    return orders.soldBetween(storeId, period.from(), period.to());
  }

  @Override
  public void requireInStore(UUID storeId, UUID orderId) {
    var _ = orders.findByIdAndStoreId(orderId, storeId).orElseThrow(BusinessException::notFound);
  }

  @Override
  public Account lockAccount(UUID storeId, UUID orderId) {
    var order = lock(orderId);
    if (!order.storeId().equals(storeId)) {
      throw BusinessException.notFound();
    }
    long total = order.total(lines.gross(orderId));
    return new Account(
        order.label(),
        order.open(),
        order.awaitingReturn(),
        total,
        total - order.held(),
        order.billPrintedAt() != null,
        order.channel());
  }

  @Override
  public void handOver(CurrentUser user, UUID orderId) {
    var order = lock(orderId);
    if (!order.open()) {
      return;
    }
    requirePaid(order);
    for (var line : lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId)) {
      serve(user, line);
    }
    close(user, order);
  }

  @Override
  public void recordPayment(CurrentUser user, UUID orderId, long amount) {
    lock(orderId).addPaid(amount);
    events.save(new OrderEvent(Kind.PAID, user.userId(), orderId, null, null, amount));
  }

  @Override
  public long recordRefund(CurrentUser user, UUID orderId, UUID refundId, long amount) {
    var order = lock(orderId);
    long withoutGoods = refunded(user, order, refundId, amount, amount);
    if (order.status() == OrderStatus.COMPLETED) {
      announceRefund(user, order, refundId, 0);
    }
    return withoutGoods;
  }

  /** {@code goodsBack}: giá trước giảm của mọi hàng đã trả từ trước tới giờ. */
  void announceRefund(CurrentUser user, SalesOrder order, UUID sourceId, long goodsBack) {
    var charges = pricing.charges(order.id());
    long total = order.total(charges.gross());
    long refunded = total - order.held();
    var charged =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(order.id()).stream()
            .filter(OrderLine::charged)
            .toList();
    var approved =
        returns.findAllByOrderIdOrderByRequestedAtAscIdAsc(order.id()).stream()
            .filter(r -> r.status() == ApprovalStatus.APPROVED)
            .toList();
    var back =
        approved.stream()
            .flatMap(r -> r.lines().stream())
            .collect(
                Collectors.toMap(
                    OrderReturn.Line::lineId, OrderReturn.Line::quantity, Integer::sum));
    publisher.publishEvent(
        new OrderRefunded(
            order.storeId(),
            order.id(),
            sourceId,
            user.userId(),
            refunded,
            total,
            goodsBack,
            charges.dishes(),
            pricing.keptItems(order, charged, back),
            refunded - approved.stream().mapToLong(OrderReturn::amount).sum()));
  }

  /** Trả tổng đã hoàn mà không có hàng của đơn; 0 nếu lần này không thêm vào tổng đó. */
  public long refunded(
      CurrentUser user, SalesOrder order, UUID refundId, long amount, long withoutGoods) {
    order.addRefunded(amount);
    events.save(new OrderEvent(Kind.REFUNDED, user.userId(), order.id(), null, null, amount));
    if (order.status() != OrderStatus.COMPLETED) {
      return 0; // thu nhầm rồi sửa trước khi đóng đơn: doanh thu không đổi
    }
    salesRefunds.saveAndFlush(new SalesRefund(refundId, order, amount, withoutGoods));
    return withoutGoods == 0 ? 0 : salesRefunds.withoutGoods(order.id());
  }

  @Override
  public DaySales salesOn(UUID storeId, LocalDate day) {
    var totals = lines.dayTotals(storeId, day, day);
    var adjusted = orders.dayAdjustments(storeId, day);
    return new DaySales(
        orders.countByStoreIdAndBusinessDateAndStatus(storeId, day, OrderStatus.COMPLETED),
        orders.countByStoreIdAndBusinessDateAndStatus(storeId, day, OrderStatus.OPEN),
        totals.gross() - adjusted.discount() + adjusted.surcharge(),
        adjusted.discount(),
        adjusted.surcharge(),
        salesRefunds.total(storeId, day, day),
        totals.cancelledItems(),
        totals.cancelledAmount(),
        cancelRequests.refusedAfterCancel(storeId, day),
        byHour(orders.closedOn(storeId, day)));
  }

  /** Giữ thứ tự thời gian: đơn lúc 01:00 đứng sau đơn 23:00 của cùng ngày kinh doanh. */
  private static List<HourSales> byHour(List<SalesOrderRepository.Closed> closed) {
    var hours = new LinkedHashMap<Integer, HourSales>();
    for (var order : closed) {
      var hour = BusinessDay.hourOf(order.at());
      hours.merge(
          hour,
          new HourSales(hour, 1, order.sales()),
          (a, b) -> new HourSales(a.hour(), a.orders() + 1, a.sales() + b.sales()));
    }
    return List.copyOf(hours.values());
  }

  @Override
  public List<CancelRate> cancelRates(UUID storeId, LocalDate from) {
    var cancelled =
        events.ordersCancelled(storeId, from).stream()
            .collect(
                Collectors.toMap(
                    OrderEventRepository.PersonCount::userId,
                    OrderEventRepository.PersonCount::count));
    return events.ordersHandled(storeId, from).stream()
        .map(h -> new CancelRate(h.userId(), h.count(), cancelled.getOrDefault(h.userId(), 0L)))
        .toList();
  }

  private SalesOrder find(UUID orderId) {
    return orders.findById(orderId).orElseThrow(BusinessException::notFound);
  }

  private SalesOrder lock(UUID orderId) {
    return orders.lock(orderId).orElseThrow(BusinessException::notFound);
  }
}
