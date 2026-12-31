package vn.omnistock.printing.internal;

import java.util.List;
import java.util.stream.Stream;
import vn.omnistock.printing.PrintKind;

/** Biến chèn được vào dòng chữ. Không có số điện thoại khách: phiếu hay bị bỏ quên trên bàn. */
final class PrintVariable {
  private static final List<String> EVERYWHERE =
      List.of("shop.name", "store.name", "store.address", "store.phone", "print.by", "print.at");
  private static final List<String> ORDER =
      List.of(
          "order.number",
          "order.label",
          "order.openedAt",
          "order.day",
          "order.total",
          "order.paid",
          "order.due");
  private static final List<String> CUSTOMER =
      List.of("customer.name", "customer.points", "customer.earned");
  private static final List<String> DELIVERY =
      List.of("delivery.recipient", "delivery.dueAt", "delivery.driver");
  private static final List<String> QUOTE =
      List.of("quote.number", "quote.title", "quote.customer", "quote.total", "quote.validUntil");

  private PrintVariable() {}

  static List<String> of(PrintKind kind) {
    return switch (kind) {
      case BILL, RECEIPT -> join(ORDER, CUSTOMER, EVERYWHERE);
      case DELIVERY -> join(ORDER, DELIVERY, EVERYWHERE);
      case QUOTE -> join(QUOTE, EVERYWHERE);
      case KITCHEN, RETURN, CASH_MOVE, SHIFT, STOCK -> List.of();
    };
  }

  @SafeVarargs
  private static List<String> join(List<String>... groups) {
    return Stream.of(groups).flatMap(List::stream).toList();
  }
}
