package vn.omnistock.ordering.internal;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import vn.omnistock.ordering.Period;

/** Tiền dịch vụ bán kèm hàng, như công lắp đặt (docs/specs/CAT-9). */
@Component
@RequiredArgsConstructor
class ServiceSales {
  private final OrderLineRepository lines;
  private final OrderDiscountRepository discounts;

  /** Khách thực trả sau giảm giá, chưa trừ hoàn tiền. Nơi gọi đã kiểm quyền. */
  long paid(UUID storeId, Period period) {
    var narrow =
        discounts.findNarrow(storeId, period.from(), period.to()).stream()
            .collect(Collectors.groupingBy(OrderDiscount::orderId));
    return lines.soldWithServices(storeId, period.from(), period.to()).stream()
        .collect(Collectors.groupingBy(OrderLineRepository.SoldLine::orderId))
        .values()
        .stream()
        .mapToLong(order -> paid(order, narrow.getOrDefault(order.getFirst().orderId(), List.of())))
        .sum();
  }

  /** Phải chia khoản giảm trên cả đơn rồi mới lấy các dòng dịch vụ. */
  private static long paid(List<OrderLineRepository.SoldLine> order, List<OrderDiscount> narrow) {
    var paid =
        OrderPricing.paid(
            order.stream()
                .map(l ->
                    new OrderPricing.Sold(l.lineId(), l.itemId(), l.amount(), l.giftId() != null))
                .toList(),
            order.getFirst().discount(),
            narrow);
    return order.stream()
        .filter(OrderLineRepository.SoldLine::service)
        .mapToLong(l -> paid.getOrDefault(l.lineId(), 0L))
        .sum();
  }
}
