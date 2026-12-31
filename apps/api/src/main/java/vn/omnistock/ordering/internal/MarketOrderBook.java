package vn.omnistock.ordering.internal;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.ordering.ItemsSentToKitchen;
import vn.omnistock.ordering.MarketOrders;
import vn.omnistock.ordering.internal.OrderDiscount.Terms;
import vn.omnistock.ordering.internal.OrderDiscount.Why;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.SalesOrder.Source;
import vn.omnistock.tenancy.CurrentUser;

/** Nơi duy nhất nhận giá không lấy từ thực đơn: giá do sàn chốt (docs/specs/CHN-7, quy tắc 17). */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class MarketOrderBook implements MarketOrders {
  private final SalesOrderRepository orders;
  private final OrderRoundRepository rounds;
  private final OrderLineRepository lines;
  private final OrderDiscountRepository discounts;
  private final OrderEventRepository events;
  private final OrderOpening opening;
  private final OrderPricing pricing;
  private final ApplicationEventPublisher publisher;

  @Override
  public String open(CurrentUser user, Sale sale) {
    var order =
        opening.withoutTable(
            user,
            sale.storeId(),
            sale.id(),
            OrderKind.COUNTER,
            new Source(sale.channel(), sale.code()),
            null);
    order.importedBy(sale.importId(), sale.orderedAt());
    // Bảng dòng món có khóa ngoại tới lượt gọi nên lượt phải xuống database trước.
    rounds.saveAndFlush(
        new OrderRound(sale.id(), sale.id(), Sha256.hex(sale.lines().toString()), user.userId()));
    for (int i = 0; i < sale.lines().size(); i++) {
      var line = sale.lines().get(i);
      var sold =
          new OrderLine(
              order, sale.id(), i, line.quote().at(line.unitPrice(), null), line.quantity(), null);
      sold.soldInsteadOf(line.quote().unitPrice());
      lines.save(sold);
    }
    if (sale.voucher() > 0) {
      takeVoucher(user, order, sale.voucher());
    }
    pricing.reprice(order);
    events.save(new OrderEvent(Kind.ROUND_SENT, user.userId(), order.id(), null, null, sale.id()));
    publisher.publishEvent(
        new ItemsSentToKitchen(sale.storeId(), sale.id(), user.userId(), portions(sale.lines())));
    return order.title();
  }

  /** Shop đã cho khoản này trên sàn rồi, nên không xét hạn mức giảm giá của người nhập. */
  private void takeVoucher(CurrentUser user, SalesOrder order, long amount) {
    var discount =
        new OrderDiscount(
            UUID.randomUUID(),
            order,
            Terms.manual(null, amount),
            new Why(DiscountReason.PROMOTION, "Voucher shop trên sàn"),
            user.userId());
    discount.decide(true, user.userId());
    discounts.saveAndFlush(discount);
    events.save(
        new OrderEvent(Kind.DISCOUNT_APPROVED, user.userId(), order.id(), null, 0L, amount));
  }

  private static List<ItemsSentToKitchen.Line> portions(List<Line> lines) {
    return IntStream.range(0, lines.size())
        .mapToObj(i -> {
          var line = lines.get(i);
          return new ItemsSentToKitchen.Line(
              i,
              line.quote().itemId(),
              List.of(),
              line.quote().parts().stream()
                  .map(p -> new ItemsSentToKitchen.Part(p.itemId(), p.quantity()))
                  .toList(),
              line.quantity(),
              null);
        })
        .toList();
  }

  @Override
  public Map<String, Known> known(SalesChannel channel, Collection<String> codes) {
    return codes.isEmpty()
        ? Map.of()
        : orders.findWithCodes(channel, codes).stream()
            .collect(
                Collectors.toMap(
                    o -> Objects.requireNonNull(o.channelCode()),
                    o ->
                        new Known(
                            o.id(),
                            o.storeId(),
                            o.title(),
                            o.paid() > 0 && o.refunded() >= o.paid())));
  }
}
