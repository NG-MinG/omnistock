package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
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
import vn.omnistock.ordering.GuestOrder;
import vn.omnistock.ordering.ItemsSentToKitchen;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.OrderRefunded;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.ServicePeople;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.OrderLineRepository.GroupSales;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StaffDirectory;

/** Phần đơn hàng mà bàn và thu tiền dùng tới. */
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
  private final ServiceChargeRepository serviceCharges;
  private final OrderPricing pricing;
  private final OrderOpening opening;
  private final BillService bills;
  private final BuffetBook buffets;
  private final MenuQuotes menu;
  private final ServicePeople people;
  private final StaffDirectory staff;
  private final SetupProgress progress;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Override
  public void open(CurrentUser user, UUID storeId, UUID orderId, String label, long surcharge) {
    opening.atTable(user, storeId, orderId, label, surcharge);
  }

  @Override
  public void addSurcharge(CurrentUser user, UUID mainId, long amount, String tableName) {
    var group = bills.lockGroup(mainId);
    var into =
        BillService.receiving(group.getFirst(), group.stream().filter(SalesOrder::open).toList());
    into.requireOpen();
    into.addSurcharge(amount);
    pricing.reprice(into);
    audit.record(
        user.userId(),
        "SURCHARGE_ADDED",
        Map.of("orderId", into.id(), "amount", amount, "table", tableName));
  }

  @Override
  public void seat(
      CurrentUser user, UUID mainId, @Nullable Integer guests, @Nullable String reason) {
    var main = lock(mainId);
    buffets.seat(user, main, guests, reason);
    main.seat(guests);
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, Buffet> buffets(Collection<UUID> mainIds) {
    return buffets.views(mainIds);
  }

  @Override
  public MenuQuotes.@Nullable Buffet ticketsOf(UUID mainId) {
    return buffets.peek(mainId, Instant.now());
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, Integer> guests(Collection<UUID> mainIds) {
    return mainIds.isEmpty()
        ? Map.of()
        : orders.findGuests(mainIds).stream()
            .collect(
                Collectors.toMap(
                    SalesOrderRepository.Seated::mainId, SalesOrderRepository.Seated::guests));
  }

  @Override
  public void addTime(UUID orderId, long amount) {
    changeTime(orderId, amount);
  }

  @Override
  public void changeTime(UUID orderId, long difference) {
    var order = lock(holding(orderId).id());
    order.requireOpen();
    order.addTime(difference);
    if (pricing.reprice(order) < order.held() && difference < 0) {
      throw BusinessException.conflict(
          "REFUND_FIRST", "Khách đã trả khoản tiền giờ này, phải hoàn tiền trước");
    }
  }

  @Override
  public boolean takeBackTime(UUID orderId, long amount) {
    var order = lock(holding(orderId).id());
    if (!order.open()
        || order.awaitingReturn()
        || order.total(lines.gross(order.id())) - amount < order.held()) {
      return false;
    }
    order.addTime(-amount);
    pricing.reprice(order);
    return true;
  }

  /** Bill đang giữ phần của {@code orderId}: chính nó, hoặc bill nó đã dồn vào. */
  private SalesOrder holding(UUID orderId) {
    var order = find(orderId);
    while (order.mergedInto() != null) {
      order = find(order.mergedInto());
    }
    return order;
  }

  @Override
  public long surcharge(UUID mainId) {
    return orders.findOpenGroups(List.of(mainId)).stream().mapToLong(SalesOrder::surcharge).sum();
  }

  @Override
  public UUID receivingBill(UUID mainId, @Nullable UUID own) {
    if (own != null) {
      var order = holding(own);
      if (order.open()) {
        return order.id();
      }
    }
    return BillService.receiving(find(mainId), orders.findOpenGroups(List.of(mainId))).id();
  }

  @Override
  public List<ClosedBill> closedBills(UUID mainId) {
    var closed = orders.findCompleted(mainId);
    var charges = pricing.chargesOf(closed.stream().map(SalesOrder::id).toList());
    return closed.stream()
        .map(o -> {
          var charged = charges.get(o.id());
          return new ClosedBill(
              o.id(), o.title(), o.main(), o.total(charged == null ? 0 : charged.gross()));
        })
        .sorted(Comparator.comparing(b -> !b.main()))
        .toList();
  }

  @Override
  public List<UUID> inGroup(UUID mainId, Collection<UUID> orderIds) {
    return orders.findInGroup(mainId, orderIds);
  }

  @Override
  @Transactional(readOnly = true)
  public List<UUID> handledBy(UUID mainId) {
    return events.peopleOf(mainId);
  }

  @Override
  public UUID join(CurrentUser user, UUID mainId, UUID otherMainId, boolean oneBill) {
    return bills.join(user, mainId, otherMainId, oneBill);
  }

  @Override
  public void separate(CurrentUser user, UUID mainId, UUID orderId, String label) {
    bills.separate(user, mainId, orderId, label);
  }

  @Override
  public void relabel(CurrentUser user, UUID mainId, String tableName, String label) {
    var group = bills.lockGroup(mainId);
    var main = group.getFirst();
    // Bill chính đã đóng thì giữ tên bàn lúc đóng, có thể không còn là bàn khách đang ngồi.
    var from = main.open() ? main.label() : tableName;
    // Bill để riêng của bàn gộp giữ tên bàn đó, vì khách vẫn ngồi đó.
    var moving = group.stream().filter(o -> o.open() && o.label().equals(from)).toList();
    int count = 0;
    for (var order : moving) {
      order.rename(label);
      for (var line : lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(order.id())) {
        events.save(new OrderEvent(Kind.MOVED, user.userId(), order.id(), line.id(), from, label));
        count++;
      }
    }
    audit.record(
        user.userId(),
        "ORDER_MOVED",
        Map.of("orderId", mainId, "from", from, "to", label, "lines", count));
  }

  @Override
  public void close(CurrentUser user, UUID mainId, @Nullable String shortReason) {
    var group = bills.lockGroup(mainId);
    var open = group.stream().filter(SalesOrder::open).toList();
    for (var order : open) {
      closeBill(user, order, open.size() == 1 ? "" : order.title() + ": ");
    }
    buffets.settle(user, group.getFirst(), shortReason);
  }

  @Override
  public boolean closeBill(
      CurrentUser user, UUID mainId, UUID orderId, @Nullable String shortReason) {
    var group = bills.lockGroup(mainId);
    var order = bills.inGroup(orderId, mainId);
    if (order.open() || order.status() == OrderStatus.MERGED) {
      closeBill(user, order, "");
      if (group.stream().noneMatch(SalesOrder::open)) {
        buffets.settle(user, group.getFirst(), shortReason);
      }
    }
    return group.stream().anyMatch(SalesOrder::open);
  }

  @Override
  public boolean anyOpen(UUID mainId) {
    return !orders.findOpenGroups(List.of(mainId)).isEmpty();
  }

  /** Khách mang đi rời quán là không gọi lại được, nên thu đủ rồi mới giao. */
  public void requirePaid(SalesOrder order) {
    order.requireOpen();
    if (order.total(lines.gross(order.id())) > order.held()) {
      throw BusinessException.conflict("NOT_FULLY_PAID", "Chưa thu đủ tiền, chưa giao được");
    }
  }

  private static void requireNoCooking(List<MenuQuotes.Quote> quotes) {
    quotes.stream()
        .filter(q -> !q.goods())
        .findFirst()
        .ifPresent(q -> {
          throw BusinessException.conflict(
              "NEEDS_KITCHEN", q.name() + " phải qua bếp, hãy bán ở Bàn hoặc Mang đi");
        });
  }

  private void serve(CurrentUser user, OrderLine line) {
    var from = line.status();
    if (from.canMoveTo(LineStatus.SERVED)) {
      line.moveTo(LineStatus.SERVED);
      events.save(
          new OrderEvent(
              Kind.LINE_STATUS, user.userId(), line.orderId(), line.id(), from, LineStatus.SERVED));
    }
  }

  private void closeBill(CurrentUser user, SalesOrder order, String which) {
    order.requireOpen();
    var orderId = order.id();
    if (cancelRequests.existsByOrderIdAndStatusAndAppliedAtIsNull(
        orderId, ApprovalStatus.PENDING)) {
      throw BusinessException.conflict(
          "CANCEL_PENDING", which + "Còn yêu cầu hủy món chưa ai duyệt");
    }
    if (discounts.existsByOrderIdAndStatus(orderId, DiscountStatus.PENDING)) {
      throw BusinessException.conflict(
          "DISCOUNT_PENDING", which + "Còn khoản giảm giá chưa ai duyệt");
    }
    var charged =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
            .filter(OrderLine::charged)
            .toList();
    if (charged.stream().anyMatch(l -> l.status() != LineStatus.SERVED)) {
      if (settings.at(order.storeId()).on(Setting.SERVE_FIRST)) {
        throw BusinessException.conflict("NOT_ALL_SERVED", which + "Còn món chưa phục vụ");
      }
      charged.forEach(l -> serve(user, l));
    }
    if (charged.isEmpty() && order.surchargeDue() > 0 && !pricing.used(order)) {
      pricing.reprice(order); // các bill khác vừa hủy hết món: không ai dùng gì
    }
    long gross = charged.stream().mapToLong(OrderLine::amount).sum();
    long due = order.total(gross) - order.held();
    if (due != 0) {
      throw due > 0
          ? BusinessException.conflict("NOT_FULLY_PAID", which + "Chưa thu đủ tiền")
          : BusinessException.conflict(
              "REFUND_FIRST", which + "Đã thu dư, phải hoàn tiền cho khách trước");
    }
    var result =
        charged.isEmpty() && order.surchargeDue() == 0
            ? OrderStatus.CANCELLED
            : OrderStatus.COMPLETED;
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
    // Dòng nhật ký giữ khóa của cả quán, nên hai bill cùng lúc không tạo hai cảnh báo.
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
    opening.withoutTable(
        user,
        sale.storeId(),
        sale.id(),
        kind,
        new SalesOrder.Source(SalesChannel.WEB, null),
        sale.guest());
    lock(sale.id()).addSurcharge(sale.deliveryFee());
    sendAgreedRound(
        user.userId(),
        sale.storeId(),
        sale.id(),
        sale.id(),
        sale.lines(),
        sale.unitPrices().stream().map(p -> new Agreed(p, null)).toList(),
        Instant.now());
  }

  @Override
  public void sendRound(
      @Nullable UUID senderId, UUID storeId, UUID orderId, UUID roundId, List<RoundLine> wanted) {
    send(senderId, storeId, orderId, roundId, wanted, i -> null, Instant.now());
  }

  @Override
  public void sendAgreedRound(
      @Nullable UUID senderId,
      UUID storeId,
      UUID orderId,
      UUID roundId,
      List<RoundLine> wanted,
      List<Agreed> agreed,
      Instant askedAt) {
    var promises =
        agreed.stream().map(a -> new Promise(a.unitPrice(), null, a.inTicket())).toList();
    send(senderId, storeId, orderId, roundId, wanted, promises::get, askedAt);
  }

  /**
   * Giá đã hứa cho một dòng; {@code quoteLineId} trống nếu không phải từ báo giá. {@code inTicket}:
   * lúc hứa thì món này theo vé của bàn.
   */
  record Promise(long price, @Nullable UUID quoteLineId, MenuQuotes.@Nullable InTicket inTicket) {}

  /** Một chuyến của báo giá. Dòng không có trong {@code promises} theo giá lúc này. */
  void sendQuotedRound(
      UUID senderId,
      UUID storeId,
      UUID orderId,
      List<RoundLine> wanted,
      Map<UUID, Promise> promises) {
    send(
        senderId,
        storeId,
        orderId,
        orderId,
        wanted,
        i -> promises.get(wanted.get(i).itemId()),
        Instant.now());
  }

  /**
   * {@code agreed}: giá đã hứa theo vị trí món; trả null là theo thực đơn. {@code askedAt}: lúc
   * khách bấm gửi, để xét giờ ngừng nhận món theo vé.
   */
  private void send(
      @Nullable UUID senderId,
      UUID storeId,
      UUID orderId,
      UUID roundId,
      List<RoundLine> wanted,
      IntFunction<@Nullable Promise> agreed,
      Instant askedAt) {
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
    var buffet = buffets.terms(order, askedAt);
    var current =
        menu.quote(
            storeId,
            order.channel(),
            wanted.stream()
                .map(l ->
                    new MenuQuotes.Choice(
                        l.itemId(),
                        l.optionIds(),
                        senderId == null ? 1 : l.quantity(),
                        l.measured()))
                .toList(),
            order.priceGroupId(),
            buffet);
    var quotes =
        IntStream.range(0, wanted.size())
            .mapToObj(i -> {
              var promise = agreed.apply(i);
              if (promise == null) {
                return current.get(i);
              }
              if (promise.inTicket() != null && buffet == null) {
                throw BusinessException.conflict(
                    "NO_TICKETS",
                    "Bàn không còn vé, " + current.get(i).name() + " không theo vé nữa");
              }
              return current.get(i).at(promise.price(), promise.inTicket());
            })
            .toList();
    quotes.stream()
        .map(MenuQuotes.Quote::groupPrice)
        .filter(Objects::nonNull)
        .findFirst()
        .ifPresent(p -> order.pricedFor(p.group()));
    if (order.kind() == OrderKind.COUNTER) {
      requireNoCooking(quotes);
    }
    var workerIds =
        wanted.stream().map(RoundLine::workerId).filter(Objects::nonNull).distinct().toList();
    var workers =
        workerIds.isEmpty()
            ? Map.<UUID, ServicePeople.Person>of()
            : people.find(storeId, workerIds);
    // Bảng dòng món có khóa ngoại tới lượt gọi nên lượt phải xuống database trước.
    rounds.saveAndFlush(new OrderRound(roundId, orderId, content, senderId));
    for (int i = 0; i < wanted.size(); i++) {
      var line = wanted.get(i);
      var promise = agreed.apply(i);
      var sold = new OrderLine(order, roundId, i, quotes.get(i), line.quantity(), line.note());
      sold.deliver(promise == null ? null : promise.quoteLineId());
      if (line.workerId() != null) {
        sold.doneBy(workers.get(line.workerId()));
      }
      lines.save(sold);
    }
    pricing.reprice(order);
    events.save(new OrderEvent(Kind.ROUND_SENT, senderId, orderId, null, null, roundId));
    publisher.publishEvent(
        new ItemsSentToKitchen(
            storeId,
            roundId,
            senderId,
            IntStream.range(0, wanted.size())
                .mapToObj(i -> {
                  var line = wanted.get(i);
                  return new ItemsSentToKitchen.Line(
                      i,
                      line.itemId(),
                      line.optionIds(),
                      quotes.get(i).parts().stream()
                          .map(p -> new ItemsSentToKitchen.Part(p.itemId(), p.quantity()))
                          .toList(),
                      line.quantity(),
                      line.measured());
                })
                .toList()));
  }

  @Override
  public GuestOrder forGuests(UUID mainId) {
    var open = orders.findOpenGroups(List.of(mainId));
    var all =
        lines.findAllByOrderIdInOrderBySentAtAscPositionAscIdAsc(
            open.stream().map(SalesOrder::id).toList());
    long discount = open.stream().mapToLong(SalesOrder::discount).sum();
    long fee = open.stream().mapToLong(SalesOrder::serviceFee).sum();
    long surcharge = open.stream().mapToLong(SalesOrder::tableCharge).sum();
    long time = open.stream().mapToLong(SalesOrder::timeCharge).sum();
    long total =
        all.stream().filter(OrderLine::charged).mapToLong(OrderLine::amount).sum()
            - discount
            + fee
            + surcharge
            + time;
    return new GuestOrder(
        total,
        discount,
        fee,
        surcharge,
        time,
        total - open.stream().mapToLong(SalesOrder::held).sum(),
        open.stream().anyMatch(o -> o.billPrintedAt() != null),
        all.stream().map(OrderLine::guestView).toList());
  }

  @Override
  public int servicePercent(UUID storeId, @Nullable UUID mainId) {
    return mainId == null
        ? serviceCharges.percent(storeId)
        : find(receivingBill(mainId, null)).servicePercent();
  }

  @Override
  public Map<UUID, Summary> summaries(Collection<UUID> mainIds) {
    var open = orders.findOpenGroups(mainIds);
    var ids = open.stream().map(SalesOrder::id).toList();
    var totals =
        lines.totals(ids).stream()
            .collect(Collectors.toMap(OrderLineRepository.Totals::orderId, Function.identity()));
    var pending =
        cancelRequests.pendingCounts(ids).stream()
            .collect(
                Collectors.toMap(
                    CancelRequestRepository.PendingCount::orderId,
                    CancelRequestRepository.PendingCount::count));
    return open.stream()
        .collect(
            Collectors.toMap(
                SalesOrder::groupId,
                o -> summary(o, totals.get(o.id()), pending.getOrDefault(o.id(), 0L)),
                Summary::plus));
  }

  private static Summary summary(
      SalesOrder order, OrderLineRepository.@Nullable Totals totals, long pendingCancels) {
    var t = totals == null ? new OrderLineRepository.Totals(order.id(), 0, 0, 0, 0) : totals;
    long total = order.total(t.gross());
    return new Summary(
        1,
        t.items() > 0,
        total,
        total - order.held(),
        t.waiting(),
        t.ready(),
        pendingCancels,
        order.billPrintedAt() != null);
  }

  @Override
  public Map<UUID, String> labels(Collection<UUID> orderIds) {
    return orders.findAllById(orderIds).stream()
        .collect(Collectors.toMap(SalesOrder::id, SalesOrder::title));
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
  public Map<UUID, AppointmentSale> ofAppointments(Collection<UUID> appointmentIds) {
    return orders.findOfAppointments(appointmentIds).stream()
        .collect(
            Collectors.toMap(
                o -> Objects.requireNonNull(o.appointmentId()),
                o -> new AppointmentSale(o.id(), o.title())));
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
        order.title(),
        order.number(),
        order.businessDate(),
        switch (order.status()) {
          case OPEN -> SaleState.OPEN;
          case COMPLETED -> SaleState.COMPLETED;
          case CANCELLED, MERGED -> SaleState.GONE;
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
        order.title(),
        order.open(),
        order.awaitingReturn(),
        order.kind() == OrderKind.DINE_IN,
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
    close(user, orderId, null);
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
        totals.gross()
            - adjusted.discount()
            + adjusted.serviceFee()
            + adjusted.surcharge()
            + adjusted.time(),
        adjusted.discount(),
        adjusted.serviceFee(),
        adjusted.surcharge(),
        adjusted.time(),
        salesRefunds.total(storeId, day, day),
        totals.cancelledItems(),
        totals.cancelledAmount(),
        totals.wastedAmount(),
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
