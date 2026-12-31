package vn.omnistock.ordering.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.ItemCancelled;
import vn.omnistock.ordering.ItemsReturned;
import vn.omnistock.ordering.OrderReturns;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class ReturnBook implements OrderReturns {

  private final OrderReturnRepository returns;
  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderEventRepository events;
  private final OrderOpening opening;
  private final OrderPricing pricing;
  private final WarrantyService warranties;
  private final OrderBook book;
  private final ApplicationEventPublisher publisher;
  private final Settings settings;

  /** Phần đã trả hoặc đang chờ duyệt trả của một dòng. */
  private record Taken(int quantity, long amount) {
    static final Taken NONE = new Taken(0, 0);

    Taken plus(Taken other) {
      return new Taken(quantity + other.quantity, amount + other.amount);
    }
  }

  @Override
  public Optional<UUID> orderOf(UUID storeId, UUID id) {
    return returns.findOrderId(id, storeId);
  }

  @Override
  public Optional<Ticket> ticket(UUID storeId, UUID id) {
    return returns
        .findByIdAndStoreId(id, storeId)
        .map(r ->
            new Ticket(r.orderId(), r.exchangeOrderId(), r.status(), r.requestedBy(), r.amount()));
  }

  @Override
  public boolean request(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, Request request, long available) {
    var order = lock(orderId);
    var content = Sha256.hex(orderId + request.toString());
    var existing = returns.findById(id);
    if (existing.isPresent()) {
      if (existing.get().content().equals(content)) {
        return false;
      }
      throw BusinessException.conflict("RETURN_REUSED", "Phiếu này đã gửi với nội dung khác");
    }
    requireReturnable(user, order);
    var accepted = accept(order, request, available);
    if (accepted.stream().mapToLong(OrderReturn.Line::amount).sum() != request.amount()) {
      throw BusinessException.conflict(
          "RETURN_CHANGED", "Số tiền hoàn vừa thay đổi, hãy xem lại rồi gửi");
    }
    var exchange = request.exchange().isEmpty() ? null : sellInstead(user, order, id, request);
    var returned =
        returns.saveAndFlush(
            new OrderReturn(id, order, request, accepted, content, exchange, user.userId()));
    warranties.hold(returned, request.serialIds());
    return true;
  }

  private void requireReturnable(CurrentUser user, SalesOrder order) {
    if (order.status() != OrderStatus.COMPLETED) {
      throw BusinessException.conflict(
          "NOT_RETURNABLE",
          order.open() ? "Đơn chưa đóng, hãy hủy món thay vì trả hàng" : "Đơn này đã hủy");
    }
    if (user.role() == Role.OWNER || user.role() == Role.MANAGER) {
      return;
    }
    var limit = cashierLimit(order);
    if (expired(order, limit)) {
      throw BusinessException.conflict(
          "RETURN_EXPIRED",
          "Đơn đã quá " + limit.toDays() + " ngày, cần chủ hoặc quản lý lập phiếu");
    }
  }

  private Duration cashierLimit(SalesOrder order) {
    return settings.at(order.storeId()).time(Setting.RETURN_BY_CASHIER);
  }

  private static boolean expired(SalesOrder order, Duration limit) {
    var closedAt = order.closedAt();
    return closedAt != null && closedAt.plus(limit).isBefore(Instant.now());
  }

  private List<OrderReturn.Line> accept(SalesOrder order, Request request, long available) {
    var charged = charged(order.id());
    var lineById = charged.stream().collect(Collectors.toMap(OrderLine::id, Function.identity()));
    var paid = pricing.paid(order, charged);
    var taken = taken(order.id());
    long left = available;
    var accepted = new ArrayList<OrderReturn.Line>();
    for (var wanted : request.lines()) {
      var line = lineById.get(wanted.lineId());
      if (line == null) {
        throw BusinessException.notFound();
      }
      if (!line.restockable() && wanted.condition() != ReturnCondition.NOT_RETURNED) {
        throw BusinessException.conflict(
            "NOT_RESTOCKABLE", line.name() + " không phải hàng cất kho, không nhận lại được");
      }
      var before = taken.getOrDefault(line.id(), Taken.NONE);
      int after = before.quantity() + wanted.quantity();
      if (after > line.quantity()) {
        throw BusinessException.conflict(
            "RETURN_TOO_MANY",
            line.name() + " chỉ còn trả được " + (line.quantity() - before.quantity()));
      }
      long share = PaidShares.part(paid.getOrDefault(line.id(), 0L), after, line.quantity());
      long amount = Math.clamp(share - before.amount(), 0, left);
      left -= amount;
      taken.merge(line.id(), new Taken(wanted.quantity(), amount), Taken::plus);
      accepted.add(new OrderReturn.Line(line.id(), wanted.quantity(), amount, wanted.condition()));
    }
    return accepted;
  }

  /** Đơn đổi dùng luôn mã của phiếu, nên gửi lại không sinh đơn thứ hai. */
  private UUID sellInstead(CurrentUser user, SalesOrder order, UUID id, Request request) {
    var storeId = order.storeId();
    if (orders.existsById(id)) {
      throw BusinessException.conflict("ORDER_REUSED", "Mã đơn này đã dùng cho đơn khác");
    }
    // Khách được giá nhóm ở đơn cũ thì hàng đổi cũng vậy.
    opening
        .withoutTable(user, storeId, id, OrderKind.COUNTER, SalesOrder.Source.DIRECT, null)
        .soldTo(order.buyerId(), order.priceGroupId());
    book.sendRound(user.userId(), storeId, id, id, request.exchange());
    lock(id).awaitReturn();
    return id;
  }

  @Override
  public long approve(CurrentUser user, UUID id) {
    var decided = decide(user, id, ApprovalStatus.APPROVED);
    var order = lock(decided.orderId());
    if (decided.exchangeOrderId() != null) {
      lock(decided.exchangeOrderId()).returnDecided();
    }
    putBack(user, decided);
    warranties.release(user, id);
    long withoutGoods = decided.amount() == 0 ? 0 : refund(user, order, decided);
    book.announceRefund(user, order, id, goodsBack(order.id()));
    return withoutGoods;
  }

  private long refund(CurrentUser user, SalesOrder order, OrderReturn decided) {
    long withoutGoods =
        decided.lines().stream()
            .filter(l -> l.condition() == ReturnCondition.NOT_RETURNED)
            .mapToLong(OrderReturn.Line::amount)
            .sum();
    return book.refunded(user, order, decided.id(), decided.amount(), withoutGoods);
  }

  /** Giá trước giảm của mọi hàng đã được duyệt trả. Món tặng không có giá. */
  private long goodsBack(UUID orderId) {
    var approved =
        returns.findAllByOrderIdOrderByRequestedAtAscIdAsc(orderId).stream()
            .filter(r -> r.status() == ApprovalStatus.APPROVED)
            .toList();
    var lineById = linesOf(approved);
    return approved.stream()
        .flatMap(r -> r.lines().stream())
        .mapToLong(l -> {
          var sold = Objects.requireNonNull(lineById.get(l.lineId()));
          return sold.giftId() != null ? 0 : sold.amount() / sold.quantity() * l.quantity();
        })
        .sum();
  }

  private void putBack(CurrentUser user, OrderReturn decided) {
    var returned = decided.lines();
    var lineById = linesOf(List.of(decided));
    var back =
        IntStream.range(0, returned.size())
            .filter(i -> returned.get(i).condition() != ReturnCondition.NOT_RETURNED)
            .mapToObj(i -> {
              var line = returned.get(i);
              var sold = Objects.requireNonNull(lineById.get(line.lineId()));
              return new ItemsReturned.Line(
                  i,
                  sold.roundId(),
                  sold.position(),
                  line.quantity(),
                  line.condition() == ReturnCondition.DAMAGED);
            })
            .toList();
    if (!back.isEmpty()) {
      publisher.publishEvent(
          new ItemsReturned(decided.storeId(), decided.id(), user.userId(), back));
    }
  }

  @Override
  public void reject(CurrentUser user, UUID id) {
    var exchangeId = decide(user, id, ApprovalStatus.REJECTED).exchangeOrderId();
    warranties.keep(id);
    if (exchangeId == null) {
      return;
    }
    var exchange = lock(exchangeId);
    exchange.returnDecided();
    for (var line : charged(exchangeId)) {
      var from = line.status();
      line.cancel();
      events.save(
          new OrderEvent(
              Kind.LINE_STATUS, user.userId(), exchangeId, line.id(), from, line.status()));
      publisher.publishEvent(
          new ItemCancelled(
              exchange.storeId(),
              line.id(),
              line.roundId(),
              line.position(),
              line.quantity(),
              false,
              user.userId()));
    }
    lines.flush();
    pricing.reprice(exchange);
    book.close(user, exchangeId, null);
  }

  private OrderReturn decide(CurrentUser user, UUID id, ApprovalStatus decision) {
    var found = returns.findById(id).orElseThrow(BusinessException::notFound);
    found.decide(decision, user.userId());
    return found;
  }

  @Override
  public List<ReturnableLine> returnable(UUID orderId) {
    var order = orders.findById(orderId).orElseThrow(BusinessException::notFound);
    if (order.status() != OrderStatus.COMPLETED) {
      return List.of();
    }
    var charged = charged(orderId);
    var paid = pricing.paid(order, charged);
    var taken = taken(orderId);
    return charged.stream()
        .map(l -> {
          var before = taken.getOrDefault(l.id(), Taken.NONE);
          return new ReturnableLine(
              l.id(),
              l.itemId(),
              l.name(),
              l.optionNames(),
              l.restockable(),
              l.quantity(),
              paid.getOrDefault(l.id(), 0L),
              before.quantity(),
              before.amount());
        })
        .toList();
  }

  @Override
  public boolean needsManager(UUID orderId) {
    return orders.findById(orderId).filter(o -> expired(o, cashierLimit(o))).isPresent();
  }

  @Override
  public List<Return> ofOrder(UUID orderId) {
    return views(
        returns.findAllByOrderIdOrExchangeOrderIdOrderByRequestedAtAscIdAsc(orderId, orderId));
  }

  @Override
  public List<Return> pending(UUID storeId) {
    return views(
        returns.findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
            storeId, ApprovalStatus.PENDING));
  }

  @Override
  public long countPending(UUID storeId) {
    return returns.countByStoreIdAndStatus(storeId, ApprovalStatus.PENDING);
  }

  private List<Return> views(List<OrderReturn> found) {
    if (found.isEmpty()) {
      return List.of();
    }
    var exchangeIds = found.stream().flatMap(r -> Stream.ofNullable(r.exchangeOrderId())).toList();
    var orderById =
        orders
            .findAllById(
                Stream.concat(found.stream().map(OrderReturn::orderId), exchangeIds.stream())
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(SalesOrder::id, Function.identity()));
    var sold =
        lines.findAllByOrderIdInOrderBySentAtAscPositionAscIdAsc(exchangeIds).stream()
            .collect(Collectors.groupingBy(OrderLine::orderId));
    var lineById = linesOf(found);
    return found.stream()
        .map(r -> {
          var order = Objects.requireNonNull(orderById.get(r.orderId()));
          var exchange = r.exchangeOrderId() == null ? null : orderById.get(r.exchangeOrderId());
          return new Return(
              r.id(),
              r.orderId(),
              order.title(),
              order.closedAt(),
              r.status(),
              r.amount(),
              r.reason(),
              r.note(),
              r.requestedBy(),
              r.requestedAt(),
              r.decidedBy(),
              r.lines().stream()
                  .map(l -> {
                    var line = Objects.requireNonNull(lineById.get(l.lineId()));
                    return new ReturnedLine(
                        line.name(), line.optionNames(), l.quantity(), l.amount(), l.condition());
                  })
                  .toList(),
              exchange == null
                  ? null
                  : exchangeView(exchange, sold.getOrDefault(exchange.id(), List.of())));
        })
        .toList();
  }

  private static Exchange exchangeView(SalesOrder order, List<OrderLine> all) {
    long total =
        order.total(all.stream().filter(OrderLine::charged).mapToLong(OrderLine::amount).sum());
    return new Exchange(
        order.id(),
        order.title(),
        order.open(),
        total,
        total - order.held(),
        all.stream().map(l -> new ExchangeLine(l.name(), l.optionNames(), l.quantity())).toList());
  }

  private Map<UUID, OrderLine> linesOf(Collection<OrderReturn> found) {
    return lines
        .findAllById(
            found.stream()
                .flatMap(r -> r.lines().stream())
                .map(OrderReturn.Line::lineId)
                .distinct()
                .toList())
        .stream()
        .collect(Collectors.toMap(OrderLine::id, Function.identity()));
  }

  private List<OrderLine> charged(UUID orderId) {
    return lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
        .filter(OrderLine::charged)
        .toList();
  }

  private Map<UUID, Taken> taken(UUID orderId) {
    var taken = new HashMap<UUID, Taken>();
    returns.findAllByOrderIdOrderByRequestedAtAscIdAsc(orderId).stream()
        .filter(r -> r.status() != ApprovalStatus.REJECTED)
        .flatMap(r -> r.lines().stream())
        .forEach(l -> taken.merge(l.lineId(), new Taken(l.quantity(), l.amount()), Taken::plus));
    return taken;
  }

  private SalesOrder lock(UUID orderId) {
    return orders.lock(orderId).orElseThrow(BusinessException::notFound);
  }
}
