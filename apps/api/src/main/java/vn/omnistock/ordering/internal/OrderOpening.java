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
  private final ServiceChargeRepository serviceCharges;

  public void atTable(CurrentUser user, UUID storeId, UUID id, String label, long surcharge) {
    var order = new SalesOrder(id, storeId, label, user.userId());
    order.chargeService(serviceCharges.percent(storeId));
    order.addSurcharge(surcharge);
    order.numbered(next(order));
    save(user, order, null);
  }

  public SalesOrder withoutTable(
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
    return save(user, order, null);
  }

  /** Bill mới tách từ {@code source}. */
  public SalesOrder split(CurrentUser user, UUID id, SalesOrder source, int billNo) {
    var order = new SalesOrder(id, source, billNo, user.userId());
    order.numbered(next(order));
    return save(user, order, source.id());
  }

  private SalesOrder save(CurrentUser user, SalesOrder order, @Nullable UUID source) {
    var saved = orders.save(order);
    events.save(
        new OrderEvent(Kind.OPENED, user.userId(), order.id(), null, source, order.title()));
    return saved;
  }

  /** Sau khi có số: người ghi trùng mã ở cùng cửa hàng đã xong transaction. */
  private void requireNewCode(SalesOrder order) {
    var code = order.channelCode();
    if (code == null) {
      return;
    }
    orders
        .findWithCode(order.storeId(), order.channel(), code, order.businessDate())
        .ifPresent(o -> {
          throw BusinessException.conflict(
              "CHANNEL_CODE_USED", "Mã " + code + " đã ghi ở đơn " + o.title());
        });
  }

  private int next(SalesOrder order) {
    return orders.nextNumber(order.storeId(), order.businessDate());
  }
}
