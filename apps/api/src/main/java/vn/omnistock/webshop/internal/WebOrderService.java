package vn.omnistock.webshop.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.Couriers;
import vn.omnistock.stock.StockHolds;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.webshop.internal.WebOrder.Carrier;
import vn.omnistock.webshop.internal.WebOrder.Line;
import vn.omnistock.webshop.internal.WebOrder.Status;

/** Phía cửa hàng của đơn web: nhận, làm, giao. Tiền thu ở đơn bán cùng ID. */
@Service
@RequiredArgsConstructor
class WebOrderService {
  private static final Role[] DESK = {Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER};
  private static final Role[] CARRIERS = {
    Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER, Role.DRIVER
  };
  private static final Duration SHOWN_AFTER_END = Duration.ofHours(24);
  private static final Duration HOLD_AFTER_DUE = Duration.ofDays(1);
  private static final int MOST_LISTED = 300;

  private final WebOrderRepository orders;
  private final Orders sales;
  private final StockHolds holds;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final Couriers couriers;
  private final AuditLog audit;

  /** Tài xế chỉ thấy đơn mình đang giao hoặc đang giữ tiền. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<WebOrderView> current(CurrentUser user, UUID storeId) {
    user.require(CARRIERS);
    stores.requireAccess(user, storeId);
    var found =
        !user.is(DESK)
            ? orders.findCarriedBy(storeId, user.userId())
            : orders.findCurrent(
                storeId, Instant.now().minus(SHOWN_AFTER_END), Limit.of(MOST_LISTED));
    return views(found);
  }

  @Transactional(readOnly = true)
  public List<Deliverer> deliverers(CurrentUser user, UUID storeId) {
    requireDesk(user, storeId);
    return staff.workingAt(storeId).stream()
        .filter(WebOrderService::carries)
        .map(Deliverer::of)
        .toList();
  }

  /** Đơn hẹn giờ chỉ mới hứa với khách; đơn cần ngay thì làm luôn. */
  @Transactional
  public WebOrderView accept(CurrentUser user, UUID storeId, UUID id) {
    requireDesk(user, storeId);
    var order = lock(storeId, id);
    if (order.status() == Status.ACCEPTED || order.status() == Status.PREPARING) {
      return view(order);
    }
    order.require("Đơn này đã được xử lý", Status.WAITING);
    var due = order.dueAt();
    if (due == null) {
      prepare(user, order);
    } else {
      order.accept(user.userId());
      holds.holdUntil(id, due.plus(HOLD_AFTER_DUE));
    }
    return view(order);
  }

  @Transactional
  public WebOrderView start(CurrentUser user, UUID storeId, UUID id) {
    requireDesk(user, storeId);
    var order = lock(storeId, id);
    if (order.status() == Status.PREPARING) {
      return view(order);
    }
    order.require("Đơn này không còn chờ làm", Status.ACCEPTED);
    prepare(user, order);
    return view(order);
  }

  @Transactional
  public WebOrderView reject(CurrentUser user, UUID storeId, UUID id, String reason) {
    requireDesk(user, storeId);
    var order = lock(storeId, id);
    if (order.status() == Status.REJECTED) {
      return view(order);
    }
    order.require("Đơn này đã làm rồi, hãy hủy từng món ở đơn", Status.WAITING, Status.ACCEPTED);
    order.reject(user.userId(), reason);
    holds.holdUntil(id, Instant.now());
    audit.record(user.userId(), "WEB_ORDER_REJECTED", Map.of("orderId", id, "reason", reason));
    return view(order);
  }

  /** Giao đi, hoặc đổi người giao. */
  @Transactional
  public WebOrderView dispatch(CurrentUser user, UUID storeId, UUID id, Carrier carrier) {
    requireDesk(user, storeId);
    var order = lock(storeId, id);
    if (!order.delivery()) {
      throw BusinessException.conflict("PICKUP_ORDER", "Khách tới lấy đơn này");
    }
    if (order.status() == Status.DELIVERING && carrier.equals(order.carrier())) {
      return view(order);
    }
    requireUsable(storeId, id, carrier);
    order.require(
        "Đơn này không còn chờ giao", Status.PREPARING, Status.RETURNED, Status.DELIVERING);
    var account = sales.summaries(List.of(id)).get(id);
    if (account == null) {
      throw BusinessException.conflict("WEB_ORDER_CHANGED", "Đơn này đã đóng");
    }
    if (account.waiting() > 0) {
      throw BusinessException.conflict("NOT_READY", "Bếp chưa làm xong đơn này");
    }
    var before = order.carrier();
    order.dispatch(carrier);
    if (before != null && !before.equals(carrier)) {
      audit.record(
          user.userId(),
          "WEB_ORDER_DRIVER_CHANGED",
          Map.of("orderId", id, "from", describe(before), "to", describe(carrier)));
    }
    return view(order);
  }

  private void requireUsable(UUID storeId, UUID orderId, Carrier carrier) {
    if (carrier.courierId() != null) {
      couriers.requireUsable(carrier.courierId(), carrier.code(), orderId);
    } else if (staff.workingAt(storeId).stream()
        .noneMatch(c -> c.userId().equals(carrier.driverId()) && carries(c))) {
      throw BusinessException.notFound();
    }
  }

  /** Cho nhật ký: mã, không ghi tên. */
  private static String describe(Carrier carrier) {
    return carrier.courierId() == null
        ? "driver " + carrier.driverId()
        : "courier " + carrier.courierId();
  }

  /**
   * Người của quán giao xong thì còn giữ tiền tới khi nộp. Đơn vị giao hàng thì giữ tiền tới kỳ đối
   * soát, nên bill chuyển sang sổ của họ và đơn đóng luôn.
   */
  @Transactional
  public WebOrderView deliver(CurrentUser user, UUID storeId, UUID id) {
    user.require(CARRIERS);
    user.requireRight(Right.DELIVERED);
    stores.requireAccess(user, storeId);
    // Thu ngân đóng đơn bán thì khóa đơn bán trước, đơn web sau: ở đây phải theo cùng thứ tự.
    if (orders.isWithCourier(id, storeId)) {
      sales.lockAccount(storeId, id);
    }
    var order = lockCarried(user, storeId, id);
    boolean outside = order.courierId() != null;
    if (order.status() != Status.DELIVERED && !(outside && order.status() == Status.DONE)) {
      order.require("Đơn này không còn đang giao", Status.DELIVERING);
      order.delivered();
      if (order.courierId() != null) {
        couriers.collected(user, storeId, id, order.courierId(), order.courierCode());
        sales.handOver(user, id); // đóng đơn bán, rồi đơn này đóng theo ở on(OrderClosed)
      }
      audit.record(
          user.userId(),
          "WEB_ORDER_DELIVERED",
          Map.of("orderId", id, "carrier", describe(Objects.requireNonNull(order.carrier()))));
    }
    return view(order);
  }

  @Transactional
  public WebOrderView bringBack(CurrentUser user, UUID storeId, UUID id, String reason) {
    var order = lockCarried(user, storeId, id);
    if (order.status() != Status.RETURNED) {
      order.require("Đơn này không còn đang giao", Status.DELIVERING);
      order.returned(reason);
      audit.record(
          user.userId(),
          "WEB_ORDER_RETURNED",
          Map.of(
              "orderId",
              id,
              "carrier",
              describe(Objects.requireNonNull(order.carrier())),
              "reason",
              reason));
    }
    return view(order);
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(OrderClosed event) {
    orders
        .lock(event.orderId(), event.storeId())
        .filter(o -> !o.status().ended())
        .ifPresent(o -> o.close(event.completed()));
  }

  private void prepare(CurrentUser user, WebOrder order) {
    holds.holdUntil(order.id(), Instant.now());
    sales.openWeb(
        user,
        new Orders.WebSale(
            order.storeId(),
            order.id(),
            order.delivery(),
            Objects.requireNonNullElse(order.guestName(), "Khách"),
            order.deliveryFee(),
            order.roundLines(),
            order.lines().stream().map(Line::unitPrice).toList()));
    order.prepare(user.userId());
  }

  private WebOrder lock(UUID storeId, UUID id) {
    return orders.lock(id, storeId).orElseThrow(BusinessException::notFound);
  }

  private WebOrder lockCarried(CurrentUser user, UUID storeId, UUID id) {
    user.require(CARRIERS);
    user.requireRight(Right.DELIVERED);
    stores.requireAccess(user, storeId);
    var order = lock(storeId, id);
    boolean own = user.userId().equals(order.driverId());
    if (!user.is(DESK) && !own) {
      throw BusinessException.notFound();
    }
    if (!own) {
      user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    }
    return order;
  }

  private static boolean carries(StaffDirectory.Colleague c) {
    return Stream.of(CARRIERS).anyMatch(c.roles()::contains);
  }

  private void requireDesk(CurrentUser user, UUID storeId) {
    user.require(DESK);
    user.requireRight(Right.WEB_ORDER);
    stores.requireAccess(user, storeId);
  }

  private WebOrderView view(WebOrder order) {
    return views(List.of(order)).getFirst();
  }

  private List<WebOrderView> views(List<WebOrder> found) {
    var accounts =
        sales.summaries(
            found.stream().filter(WebOrderService::inTheMaking).map(WebOrder::id).toList());
    var names =
        staff.displayNames(
            found.stream().map(WebOrder::driverId).filter(Objects::nonNull).distinct().toList());
    var carriers =
        couriers.names(
            found.stream().map(WebOrder::courierId).filter(Objects::nonNull).distinct().toList());
    return found.stream()
        .map(o ->
            WebOrderView.of(
                o,
                accounts.get(o.id()),
                o.driverId() == null ? null : names.get(o.driverId()),
                o.courierId() == null ? null : carriers.get(o.courierId())))
        .toList();
  }

  private static boolean inTheMaking(WebOrder order) {
    return switch (order.status()) {
      case PREPARING, DELIVERING, DELIVERED, RETURNED -> true;
      default -> false;
    };
  }
}
