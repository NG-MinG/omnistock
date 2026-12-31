package vn.omnistock.einvoice.internal;

import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.customer.CustomerErased;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.OrderMerged;
import vn.omnistock.ordering.Orders;

/** Yêu cầu đi theo đơn của nó. Chạy trong transaction của đơn, đơn đang bị khóa. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class InvoiceFollower {
  private final InvoiceRequestRepository requests;
  private final Orders orders;

  @EventListener
  public void on(OrderClosed event) {
    requests
        .findCurrent(event.orderId())
        .ifPresent(r -> {
          long total = orders.lockSale(event.storeId(), event.orderId()).total();
          if (event.completed() && total > 0) {
            r.ready(total);
          } else {
            r.cancel(event.closedBy(), event.completed() ? "Đơn không thu tiền" : "Đơn đã hủy");
          }
        });
  }

  @EventListener
  public void on(OrderMerged event) {
    requests
        .findCurrent(event.orderId())
        .ifPresent(r -> {
          if (requests.findCurrent(event.intoId()).isPresent()) {
            r.cancel(event.by(), "Bill đã dồn sang bill có yêu cầu khác");
          } else {
            r.moveTo(event.intoId(), orders.lockSale(event.storeId(), event.intoId()).day());
          }
        });
  }

  /** Đã ghi số thì giữ, chờ luật sư trả lời thời hạn lưu (docs/specs/EIN-1, AC12). */
  @EventListener
  public void on(CustomerErased event) {
    for (var request : requests.lockOf(event.customerId())) {
      if (request.editable()) {
        request.cancel(event.by(), "Khách yêu cầu xóa thông tin");
      }
      if (request.status() == InvoiceStatus.CANCELLED) {
        request.erase();
      }
    }
  }
}
