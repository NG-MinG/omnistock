package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.TicketsShort;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

/**
 * Vé buffet của bàn trong mọi việc khác của đơn: gọi món, hủy, gộp, tách, đóng (docs/specs/DIN-9).
 * Nơi gọi đã khóa bill; ở đây khóa thêm dòng vé của bàn, luôn sau bill.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class BuffetBook {
  private final OrderBuffetRepository buffets;
  private final OrderLineRepository lines;
  private final SalesOrderRepository orders;
  private final Settings settings;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  Optional<OrderBuffet> running(UUID mainId) {
    return buffets.lock(mainId).filter(OrderBuffet::running);
  }

  /** Dòng để ghi vé của bàn, kể cả khi bàn từng có vé rồi bỏ. */
  OrderBuffet forTable(SalesOrder main) {
    return buffets.lock(main.id()).orElseGet(() -> new OrderBuffet(main.id(), main.storeId()));
  }

  void save(OrderBuffet buffet) {
    buffets.saveAndFlush(buffet);
  }

  int tickets(UUID mainId) {
    return lines.ticketCounts(List.of(mainId)).stream()
        .mapToInt(c -> Math.toIntExact(c.tickets()))
        .sum();
  }

  /**
   * Món gọi lúc {@code at} tính theo vé nào. Trống khi cả bàn không còn vé: vé tính trên mọi bill
   * của bàn, nên bill không có vé vẫn gọi được.
   */
  MenuQuotes.@Nullable Buffet terms(SalesOrder order, Instant at) {
    return order.kind() == OrderKind.DINE_IN
        ? running(order.groupId())
            .filter(b -> tickets(b.orderId()) > 0)
            .map(b -> b.terms(at))
            .orElse(null)
        : null;
  }

  /** Như {@link #terms} nhưng không khóa, để báo giá trước khi khóa bill. */
  MenuQuotes.@Nullable Buffet peek(UUID mainId, Instant at) {
    return buffets.peek(mainId).filter(r -> tickets(mainId) > 0).map(r -> r.terms(at)).orElse(null);
  }

  /** Bàn có vé mà bớt khách là chuyện tiền, nên phải có lý do (quy tắc 22). */
  void seat(CurrentUser user, SalesOrder main, @Nullable Integer guests, @Nullable String reason) {
    var buffet = running(main.id()).orElse(null);
    var before = main.guests();
    if (buffet == null || (before == null && guests == null)) {
      return;
    }
    if (guests == null) {
      throw BusinessException.conflict("GUESTS_REQUIRED", "Bàn có vé thì phải có số khách");
    }
    buffet.seat(guests);
    if (before == null || guests >= before) {
      return;
    }
    if (reason == null) {
      throw BusinessException.conflict(
          "REASON_REQUIRED", "Bàn đang có vé, bớt khách thì phải ghi lý do");
    }
    audit.record(
        user.userId(),
        "GUESTS_LOWERED",
        Map.of(
            "orderId", main.id(),
            "table", main.label(),
            "from", before,
            "to", guests,
            "reason", reason));
  }

  /**
   * Gọi ngay trước khi hủy {@code quantity} vé. Đã gọi món theo vé thì phải còn lại ít nhất một vé
   * (quy tắc 25).
   */
  void requireTicketLeft(UUID mainId, int quantity) {
    if (tickets(mainId) <= quantity && lines.dishesInTicket(mainId) > 0) {
      throw BusinessException.conflict(
          "LAST_TICKET", "Bàn đã gọi món theo vé, chưa hủy vé cuối được. Hãy giảm giá có duyệt");
    }
  }

  /** Gọi sau khi vé đã hủy. */
  void ticketsCancelled(UUID mainId) {
    if (tickets(mainId) == 0) {
      running(mainId).ifPresent(OrderBuffet::drop);
    }
  }

  /** Gọi trước khi các bill của {@code other} theo về {@code main} (quy tắc 28). */
  void join(SalesOrder main, SalesOrder other) {
    // Khóa theo thứ tự ID như khóa bill.
    Map<UUID, OrderBuffet> found =
        Stream.of(main.id(), other.id())
            .sorted()
            .flatMap(id -> running(id).stream())
            .collect(Collectors.toMap(OrderBuffet::orderId, Function.identity()));
    var own = found.get(main.id());
    var coming = found.get(other.id());
    if (own != null && coming != null && !own.planId().equals(coming.planId())) {
      throw BusinessException.conflict(
          "OTHER_TICKETS",
          "%s ăn %s, %s ăn %s, không gộp được"
              .formatted(main.label(), own.planName(), other.label(), coming.planName()));
    }
    if (own != null && coming == null) {
      requireEmpty(other);
    }
    if (coming == null) {
      return;
    }
    // Bill đã trả của bàn kia ở lại, nên vé trong đó cũng không tính cho bàn mới.
    int guests = coming.mostGuests() - Math.toIntExact(lines.ticketsInClosedBills(other.id()));
    if (own == null) {
      requireEmpty(main);
      own = forTable(main);
      own.follow(coming, guests);
    } else {
      own.absorb(coming, guests);
    }
    coming.drop();
    save(own);
  }

  private void requireEmpty(SalesOrder main) {
    if (main.guests() != null || lines.countCharged(main.id()) > 0) {
      throw BusinessException.conflict(
          "OTHER_TICKETS", main.label() + " có khách mà chưa có vé, hãy bán vé trước khi gộp");
    }
  }

  /**
   * Gọi sau khi {@code bill} đã rời nhóm. Bill mang bao nhiêu vé thì bấy nhiêu khách đi theo, nên
   * phần thiếu vẫn ở bàn cũ (quy tắc 30).
   */
  void separate(CurrentUser user, SalesOrder main, SalesOrder bill) {
    var stays = running(main.id()).orElse(null);
    if (stays == null) {
      return;
    }
    int leaving = tickets(bill.id());
    if (leaving > 0) {
      var moved = forTable(bill);
      moved.follow(stays, leaving);
      save(moved);
      bill.seat(leaving);
      stays.left(leaving);
      var guests = main.guests();
      main.seat(guests == null || guests <= leaving ? null : guests - leaving);
      if (stays.mostGuests() == 0
          && tickets(main.id()) == 0
          && lines.dishesInTicket(main.id()) == 0) {
        stays.drop();
      }
    }
    // Bàn cũ chỉ còn các bill đã trả thì bàn đóng ngay sau đây, không còn ai để hỏi lý do.
    if (orders.findOpenGroups(List.of(main.id())).isEmpty()) {
      settle(user, main, "Tách bàn");
    }
  }

  /** Gọi sau khi bill cuối cùng của bàn đã đóng (quy tắc 21, 23). */
  void settle(CurrentUser user, SalesOrder main, @Nullable String reason) {
    var buffet = running(main.id()).orElse(null);
    if (buffet == null) {
      return;
    }
    int tickets = tickets(main.id());
    int guests = main.guests() == null ? 0 : main.guests();
    if (tickets < guests) {
      if (reason == null) {
        throw BusinessException.conflict(
            "TICKETS_SHORT",
            "Bàn có %d khách mà chỉ có %d vé, hãy chọn lý do".formatted(guests, tickets));
      }
      audit.record(
          user.userId(),
          "BUFFET_SHORT",
          Map.of(
              "orderId", main.id(),
              "table", main.label(),
              "guests", guests,
              "tickets", tickets,
              "reason", reason));
    }
    int missing = buffet.mostGuests() - tickets;
    if (missing > 0) {
      publisher.publishEvent(
          new TicketsShort(
              main.storeId(),
              main.id(),
              missing,
              buffet.mostGuests(),
              Math.multiplyExact(missing, buffet.ticketPrice()),
              Stream.concat(buffet.sellers().stream(), Stream.of(user.userId()))
                  .distinct()
                  .toList()));
    }
  }

  /** Theo ID bill chính; bàn không có vé thì không có trong kết quả. */
  Map<UUID, Orders.Buffet> views(Collection<UUID> mainIds) {
    if (mainIds.isEmpty()) {
      return Map.of();
    }
    var running = buffets.findAllByOrderIdInAndDroppedAtIsNull(mainIds);
    if (running.isEmpty()) {
      return Map.of();
    }
    var counts =
        lines.ticketCounts(running.stream().map(OrderBuffet::orderId).toList()).stream()
            .collect(
                Collectors.toMap(
                    OrderLineRepository.TicketCount::mainId, c -> Math.toIntExact(c.tickets())));
    var now = Instant.now();
    var soon = settings.at(running.getFirst().storeId()).time(Setting.BUFFET_SOON);
    return running.stream()
        .collect(
            Collectors.toMap(
                OrderBuffet::orderId,
                b ->
                    new Orders.Buffet(
                        b.planId(),
                        b.planName(),
                        counts.getOrDefault(b.orderId(), 0),
                        b.categoryIds(),
                        b.startedAt(),
                        b.endsAt() == null ? null : b.endsAt().minus(soon),
                        b.lastOrderAt(),
                        b.endsAt(),
                        b.extendedMinutes(),
                        now)));
  }
}
