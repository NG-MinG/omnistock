package vn.omnistock.ordering.internal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.SalesOrder.Source;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Nơi duy nhất tạo đơn, để số đơn liên tục. Người tạo đơn sau cùng cửa hàng chờ người trước xong
 * transaction, nên đơn bị từ chối thì số được trả lại.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class OrderOpening {
  private final SalesOrderRepository orders;
  private final OrderEventRepository events;

  public SalesOrder open(
      CurrentUser user,
      UUID storeId,
      UUID id,
      OrderKind kind,
      Source source,
      @Nullable String guest) {
    var order = new SalesOrder(id, storeId, kind, source, user.userId());
    order.numbered(next(order));
    requireNewCode(order);
    order.callFor(guest);
    var saved = orders.save(order);
    events.save(new OrderEvent(Kind.OPENED, user.userId(), order.id(), null, null, order.label()));
    return saved;
  }

  /** Sau khi có số: người ghi trùng mã ở cùng cửa hàng đã xong transaction. */
  private void requireNewCode(SalesOrder order) {
    var code = order.channelCode();
    if (code == null) {
      return;
    }
    orders
        .findWithCode(order.channel(), code)
        .ifPresent(o -> {
          throw BusinessException.conflict(
              "CHANNEL_CODE_USED", "Mã " + code + " đã ghi ở đơn " + o.label());
        });
  }

  private int next(SalesOrder order) {
    return orders.nextNumber(order.storeId(), order.businessDate());
  }
}
