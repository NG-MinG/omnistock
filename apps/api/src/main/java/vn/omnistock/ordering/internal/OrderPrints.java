package vn.omnistock.ordering.internal;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.PrintSource;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Ai in được phiếu nào của đơn, và lúc nào (docs/specs/PRN-1). */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class OrderPrints implements PrintSource {
  private static final Role[] CASHIERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderReturnRepository returns;
  private final SalesQuoteRepository quotes;
  private final OrderEventRepository events;
  private final OrderPricing pricing;
  private final StoreDirectory stores;

  @Override
  public Set<PrintKind> kinds() {
    return EnumSet.of(
        PrintKind.BILL,
        PrintKind.RECEIPT,
        PrintKind.KITCHEN,
        PrintKind.DELIVERY,
        PrintKind.RETURN,
        PrintKind.QUOTE);
  }

  @Override
  public Printed print(
      CurrentUser user, UUID storeId, PrintKind kind, UUID documentId, @Nullable String part) {
    requireDuty(user, kind);
    stores.requireAccess(user, storeId);
    return switch (kind) {
      case BILL -> bill(user, lock(storeId, documentId));
      case RECEIPT -> receipt(lock(storeId, documentId));
      case DELIVERY -> delivery(lock(storeId, documentId));
      case KITCHEN -> kitchen(storeId, documentId, part);
      case RETURN -> returned(storeId, documentId);
      case QUOTE -> quote(storeId, documentId);
      default -> throw new IllegalArgumentException(kind.name());
    };
  }

  private static void requireDuty(CurrentUser user, PrintKind kind) {
    switch (kind) {
      case BILL, RECEIPT -> {
        user.require(OrderService.ORDER_TAKERS);
        user.requireRight(Right.BILL);
      }
      case DELIVERY -> {
        user.require(OrderService.ORDER_TAKERS);
        user.requireAnyRight(Right.WEB_ORDER, Right.ORDER);
      }
      case KITCHEN -> {
        // Quyền không bị tắt chưa chắc là việc của người này, nên hỏi kèm vai trò.
        boolean orders = user.is(OrderService.ORDER_TAKERS) && user.has(Right.ORDER);
        boolean cooks = user.is(Role.OWNER, Role.MANAGER, Role.KITCHEN) && user.has(Right.COOK);
        if (!orders && !cooks) {
          throw new AccessDeniedException("Không đủ quyền");
        }
      }
      case RETURN -> {
        user.require(CASHIERS);
        user.requireRight(Right.RETURN);
      }
      case QUOTE -> {
        user.require(CASHIERS);
        user.requireRight(Right.QUOTE);
      }
      default -> throw new IllegalArgumentException(kind.name());
    }
  }

  private SalesOrder lock(UUID storeId, UUID id) {
    return orders
        .lock(id)
        .filter(o -> o.storeId().equals(storeId))
        .orElseThrow(BusinessException::notFound);
  }

  /** Dấu "đã in tạm tính" đổi cách duyệt hủy món, giảm giá, nên đơn tự giữ và tự đếm. */
  private Printed bill(CurrentUser user, SalesOrder order) {
    order.requireOpen();
    if (order.held() > 0 && due(order) <= 0) {
      throw BusinessException.conflict("BILL_PAID", "Đơn này đã thu đủ, hãy in phiếu thanh toán");
    }
    order.billPrinted();
    events.save(
        new OrderEvent(
            OrderEvent.Kind.BILL_PRINTED,
            user.userId(),
            order.id(),
            null,
            null,
            order.billPrints()));
    return new Printed(order.id(), order.billPrints());
  }

  private Printed receipt(SalesOrder order) {
    boolean paid =
        order.status() == OrderStatus.COMPLETED
            || order.open() && order.held() > 0 && due(order) <= 0;
    if (!paid) {
      throw BusinessException.conflict("NOT_PAID", "Đơn này chưa thu đủ tiền");
    }
    return new Printed(order.id(), null);
  }

  private static Printed delivery(SalesOrder order) {
    if (order.kind() != OrderKind.DELIVERY) {
      throw BusinessException.conflict("NOT_A_DELIVERY", "Đơn này không phải đơn giao");
    }
    if (!order.open() && order.status() != OrderStatus.COMPLETED) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã hủy");
    }
    return new Printed(order.id(), null);
  }

  /** Món chưa chia khu thì phiếu khu nào cũng có, như trên màn Bếp. */
  private Printed kitchen(UUID storeId, UUID roundId, @Nullable String part) {
    var sent =
        lines.findAllByRoundIdAndStoreId(roundId, storeId).stream()
            .filter(l -> !l.goods())
            .toList();
    if (sent.isEmpty()) {
      throw BusinessException.notFound();
    }
    var left =
        sent.stream()
            .filter(l -> l.status() != LineStatus.VOIDED)
            .filter(l -> part == null || l.station() == null || part.equals(l.station()))
            .toList();
    if (left.isEmpty()) {
      throw BusinessException.conflict("NOTHING_TO_COOK", "Lượt gọi này không còn món nào để nấu");
    }
    return new Printed(left.getFirst().orderId(), null);
  }

  private Printed quote(UUID storeId, UUID id) {
    if (quotes.findById(id).filter(q -> q.storeId().equals(storeId)).isEmpty()) {
      throw BusinessException.notFound();
    }
    return new Printed(null, null);
  }

  private Printed returned(UUID storeId, UUID id) {
    var slip = returns.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound);
    if (slip.status() == ApprovalStatus.REJECTED) {
      throw BusinessException.conflict("RETURN_REJECTED", "Phiếu trả này đã bị từ chối");
    }
    return new Printed(slip.orderId(), null);
  }

  private long due(SalesOrder order) {
    return order.total(pricing.charges(order.id()).gross()) - order.held();
  }

  @Override
  public Map<UUID, Document> documents(PrintKind kind, Collection<UUID> ids) {
    return titles(kind, ids).entrySet().stream()
        .collect(Collectors.toMap(Map.Entry::getKey, t -> new Document(t.getValue())));
  }

  private Map<UUID, String> titles(PrintKind kind, Collection<UUID> ids) {
    return switch (kind) {
      case QUOTE ->
          quotes.findAllById(ids).stream()
              .collect(Collectors.toMap(SalesQuote::id, q -> "Báo giá số " + q.number()));
      case RETURN -> {
        var slips = returns.findAllById(ids);
        var sold = orderTitles(slips.stream().map(OrderReturn::orderId).distinct().toList());
        yield slips.stream()
            .collect(Collectors.toMap(OrderReturn::id, r -> sold.getOrDefault(r.orderId(), "")));
      }
      case KITCHEN -> {
        var orderByRound =
            lines.findAllByRoundIdIn(ids).stream()
                .collect(Collectors.toMap(OrderLine::roundId, OrderLine::orderId, (a, b) -> a));
        var called = orderTitles(orderByRound.values().stream().distinct().toList());
        yield orderByRound.entrySet().stream()
            .collect(
                Collectors.toMap(Map.Entry::getKey, r -> called.getOrDefault(r.getValue(), "")));
      }
      default -> orderTitles(ids);
    };
  }

  private Map<UUID, String> orderTitles(Collection<UUID> ids) {
    return orders.findAllById(ids).stream()
        .collect(Collectors.toMap(SalesOrder::id, SalesOrder::title));
  }
}
