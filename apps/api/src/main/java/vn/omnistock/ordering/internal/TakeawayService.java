package vn.omnistock.ordering.internal;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BuyerNamed;
import vn.omnistock.ordering.Buyers;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.ordering.ServicePeople;
import vn.omnistock.ordering.internal.SalesOrder.Source;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Đơn không có bàn: mang đi (docs/specs/ORD-1) và bán tại quầy (docs/specs/CAT-1). */
@Service
@RequiredArgsConstructor
class TakeawayService {
  private static final Role[] CASHIERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final SalesOrderRepository orders;
  private final OrderBook book;
  private final OrderOpening opening;
  private final OrderService views;
  private final StoreDirectory stores;
  private final Buyers buyers;
  private final SalesQuoteService quotes;
  private final ServicePeople people;
  private final ApplicationEventPublisher publisher;

  /** {@code quote}: báo giá mà đơn này giao một chuyến; khi đó tên gọi là tên công trình. */
  record NewOrder(
      OrderKind kind,
      Source source,
      @Nullable String guest,
      @Nullable UUID buyer,
      @Nullable UUID quote,
      @Nullable UUID appointment,
      List<RoundLine> lines) {}

  /** {@code id} cũng là mã của lượt món đầu tiên: đơn không có bàn không bao giờ rỗng. */
  @Transactional
  public OrderView create(CurrentUser user, UUID storeId, UUID id, NewOrder wanted) {
    requireSeller(user, wanted.kind());
    stores.requireAccess(user, storeId);
    var existing = orders.findById(id);
    if (existing.isPresent()) {
      var order = existing.get();
      if (!order.storeId().equals(storeId)
          || !Objects.equals(order.quoteId(), wanted.quote())
          || !Objects.equals(order.appointmentId(), wanted.appointment())
          || !order.isFor(
              wanted.kind(),
              wanted.source(),
              wanted.quote() == null ? wanted.guest() : quotes.title(wanted.quote()))
          || !Objects.equals(order.buyerId(), wanted.buyer())) {
        throw BusinessException.conflict("ORDER_REUSED", "Mã đơn này đã dùng cho đơn khác");
      }
      book.sendRound(user.userId(), storeId, id, id, wanted.lines());
    } else {
      open(user, storeId, id, wanted);
    }
    return views.view(orders.findById(id).orElseThrow(BusinessException::notFound));
  }

  private void open(CurrentUser user, UUID storeId, UUID id, NewOrder wanted) {
    requireUnbilled(storeId, wanted.appointment());
    // Khóa báo giá trước khi lấy số đơn: hai quầy cùng giao phần cuối thì người sau phải chờ.
    var trip = wanted.quote() == null ? null : quotes.deliver(storeId, wanted.quote(), wanted);
    var buyer = wanted.buyer();
    var priceGroup = buyer == null ? null : buyers.priceGroup(buyer).orElse(null);
    var order =
        opening.withoutTable(
            user,
            storeId,
            id,
            wanted.kind(),
            wanted.source(),
            trip == null ? wanted.guest() : trip.title());
    order.soldTo(buyer, priceGroup);
    order.deliver(wanted.quote());
    order.serve(wanted.appointment());
    if (trip == null) {
      book.sendRound(user.userId(), storeId, id, id, wanted.lines());
    } else {
      book.sendQuotedRound(user.userId(), storeId, id, wanted.lines(), trip.promises());
    }
    if (buyer != null) {
      publisher.publishEvent(new BuyerNamed(user, storeId, id, buyer));
    }
  }

  /** Khóa lịch hẹn rồi mới kiểm, để hai người cùng bấm tính tiền không ra hai đơn. */
  private void requireUnbilled(UUID storeId, @Nullable UUID appointment) {
    if (appointment == null) {
      return;
    }
    people.lockArrived(storeId, appointment);
    orders.findOfAppointments(List.of(appointment)).stream()
        .findFirst()
        .ifPresent(o -> {
          throw BusinessException.conflict(
              "APPOINTMENT_BILLED", "Lịch này đã tính tiền ở đơn " + o.title());
        });
  }

  /** Giao hết cho khách rồi đóng đơn. Đơn đã đóng thì trả nguyên. */
  @Transactional
  public OrderView handOver(CurrentUser user, UUID storeId, UUID id, OrderKind kind) {
    requireSeller(user, kind);
    stores.requireAccess(user, storeId);
    var order =
        orders
            .lock(id)
            .filter(o -> o.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    if (order.kind() == OrderKind.DINE_IN) {
      throw BusinessException.conflict("AT_TABLE", "Đơn tại bàn thì đóng ở trang của bàn");
    }
    if (order.kind() != kind) {
      throw BusinessException.notFound();
    }
    book.handOver(user, id);
    return views.view(order);
  }

  private static void requireSeller(CurrentUser user, OrderKind kind) {
    boolean counter = kind == OrderKind.COUNTER;
    user.require(counter ? CASHIERS : OrderService.ORDER_TAKERS);
    user.requireRight(counter ? Right.COUNTER : Right.ORDER);
  }
}
