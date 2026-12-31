package vn.omnistock.dining.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.dining.BillDisputed;
import vn.omnistock.dining.internal.BillReport.Claim;
import vn.omnistock.dining.internal.DiningService.Place;
import vn.omnistock.dining.internal.GuestRound.RequestedLine;
import vn.omnistock.dining.internal.GuestTable.GuestBill;
import vn.omnistock.dining.internal.GuestTable.OwnRound;
import vn.omnistock.dining.internal.GuestTable.RequestedItem;
import vn.omnistock.dining.internal.GuestTable.RoundState;
import vn.omnistock.dining.internal.TableCall.CallKind;
import vn.omnistock.dining.internal.TableClocks.HourlyRate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Khách tự gọi món, không đăng nhập. Mọi thứ khách gửi lên đều có thể giả; quy tắc ở
 * docs/specs/DIN-2.
 */
@Service
@RequiredArgsConstructor
class GuestService {
  private static final Duration DIRECT_ROUNDS_WINDOW = Duration.ofMinutes(10);

  /** {@code confirmed}: phiên này do chính lượt đã được nhận của điện thoại dẫn tới. */
  private record Seat(@Nullable UUID sessionId, boolean confirmed) {}

  private final DiningService dining;
  private final DiningTableRepository tables;
  private final TableSessionRepository sessions;
  private final GuestRoundRepository rounds;
  private final TableCallRepository calls;
  private final BillReportRepository reports;
  private final TableClocks clocks;
  private final Orders orders;
  private final MenuQuotes menu;
  private final StoreDirectory stores;
  private final ApplicationEventPublisher events;
  private final Settings settings;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public GuestTable table(Guest guest) {
    return view(guest, find(guest));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public GuestMenu menu(Guest guest) {
    var storeId = find(guest).storeId();
    var shown = menu.forGuests(storeId, SalesChannel.QR);
    return settings.at(storeId).on(Setting.SHOW_BUFFET) ? shown : shown.withoutBuffets();
  }

  /** Gửi lại cùng ID và nội dung thì chỉ trả tình trạng hiện tại. */
  @Transactional
  public GuestTable placeRound(
      Guest guest, UUID id, List<RoundLine> wanted, @Nullable Long seenTotal) {
    var table = find(guest);
    var seat = seat(guest, table);
    var place = seat.sessionId() == null ? null : lockOpen(seat.sessionId(), table.storeId());
    // Mọi lượt gửi từ một mã bàn đi lần lượt, nên đếm số lượt đang chờ là đúng.
    var locked = tables.lock(table.id(), table.storeId());
    if (locked.filter(t -> guest.secret().equals(t.qrSecret())).isEmpty()) {
      throw BusinessException.unknownTableCode();
    }

    var known = rounds.findById(id);
    if (known.isPresent()) {
      if (known.get().guestHash().equals(guest.deviceHash())
          && known.get().roundLines().equals(wanted)) {
        return view(guest, table);
      }
      throw BusinessException.conflict("ROUND_REUSED", "Lượt gọi này đã gửi với nội dung khác");
    }

    if (!settings.at(table.storeId()).on(Setting.QR_ORDER)) {
      throw BusinessException.conflict(
          "QR_ORDER_OFF", "Quán không nhận gọi món qua điện thoại, bạn gọi nhân viên giúp nhé");
    }
    // Nhân viên có thể vừa mở bàn ngay trước khi ta khóa được bàn.
    var sessionId =
        place != null ? place.own().id() : sessions.findOpenIdAt(table.id()).orElse(null);
    var round =
        new GuestRound(
            id,
            table,
            sessionId,
            guest.deviceHash(),
            priced(
                table.storeId(),
                wanted,
                place == null ? null : orders.ticketsOf(place.root().mainOrderId())));
    if (seenTotal != null && seenTotal != round.total()) {
      throw BusinessException.conflict(
          "TOTAL_CHANGED", "Giá vừa đổi, bạn xem lại tổng tiền rồi gửi lại nhé");
    }
    var billId = place == null || !seat.confirmed() ? null : dining.billOf(place);
    if (place != null
        && billId != null
        && orders.closedBills(place.root().mainOrderId()).isEmpty() // có thể là người đã về
        && mayGoStraightToKitchen(guest, billId, round)) {
      orders.sendRound(null, table.storeId(), billId, id, wanted);
      round.approve(place.own().id(), null);
    } else {
      requireRoomToWait(guest, table);
    }
    rounds.saveAndFlush(round);
    return view(guest, table);
  }

  /** Đang có lời gọi cùng loại chưa xử lý thì không thêm. */
  @Transactional
  public GuestTable call(Guest guest, CallKind kind) {
    var table = find(guest);
    var sessionId = seat(guest, table).sessionId();
    if (sessionId == null) {
      throw BusinessException.conflict(
          "TABLE_NOT_OPEN", "Bàn chưa có món nào. Bạn gọi món trước, hoặc vẫy nhân viên giúp");
    }
    var session = lockOpen(sessionId, table.storeId()).own();
    var waiting = calls.findAllBySessionIdAndDoneAtIsNullOrderByKind(sessionId);
    if (waiting.stream().noneMatch(c -> c.kind() == kind)) {
      calls.saveAndFlush(new TableCall(session, kind));
    }
    return view(guest, table);
  }

  /** Mỗi lượt ngồi một lần. Chỉ ghi lại và báo chủ quán, không đổi gì ở bill. */
  @Transactional
  public GuestTable reportBill(Guest guest, UUID id, Claim claim) {
    var table = find(guest);
    var sessionId =
        billSession(guest, table)
            .orElseThrow(() ->
                BusinessException.conflict(
                    "NO_BILL", "Không còn bill nào của bạn ở bàn này. Gọi quán giúp nhé"));
    var root = dining.lockPlace(sessionId, table.storeId()).root();
    var known = reports.findByOrderId(root.mainOrderId());
    if (known.isPresent()) {
      if (known.get().sameAs(id, guest, claim)) {
        return view(guest, table);
      }
      throw BusinessException.conflict("BILL_REPORTED", "Bàn của bạn đã báo bill này rồi");
    }
    if (reports.existsById(id)) {
      throw BusinessException.conflict("BILL_REPORTED", "Lần báo này đã gửi cho bill khác");
    }
    var report = reports.saveAndFlush(new BillReport(id, root, guest, total(root), claim));
    events.publishEvent(
        new BillDisputed(
            report.storeId(),
            report.orderId(),
            report.problem(),
            report.shown(),
            report.asked(),
            report.message(),
            orders.handledBy(report.orderId())));
    return view(guest, table);
  }

  /** Lượt ngồi đang mở của điện thoại này, không có thì lượt vừa xong. */
  private Optional<UUID> billSession(Guest guest, TableRef table) {
    var seat = seat(guest, table);
    return seat.confirmed()
        ? Optional.ofNullable(seat.sessionId())
        : sessions
            .findIdsLeftBy(guest.deviceHash(), table.id(), billsSince(table.storeId()))
            .stream()
            .findFirst();
  }

  private Instant billsSince(UUID storeId) {
    return Instant.now().minus(settings.at(storeId).time(Setting.QR_BILL_KEPT));
  }

  private Instant oldestWaiting(UUID storeId) {
    return Instant.now().minus(settings.at(storeId).time(Setting.QR_ROUND_WAITS));
  }

  private @Nullable GuestBill bill(Guest guest, TableRef table) {
    return billSession(guest, table)
        .flatMap(id -> sessions.findRootId(id, table.storeId()))
        .flatMap(sessions::findById)
        .map(root ->
            new GuestBill(
                total(root), root.closedAt(), reports.existsByOrderId(root.mainOrderId())))
        .orElse(null);
  }

  /** Đang mở: đúng số khách đang thấy. Đã đóng: cộng các bill đã hoàn tất. */
  private long total(TableSession root) {
    return root.open()
        ? orders.forGuests(root.mainOrderId()).total()
        : orders.closedBills(root.mainOrderId()).stream().mapToLong(Orders.ClosedBill::total).sum();
  }

  private TableRef find(Guest guest) {
    return tables
        .findByQrSecretAndActiveTrue(guest.secret())
        .orElseThrow(BusinessException::unknownTableCode);
  }

  /** Khách đã được nhận thì đi theo phiên của họ, kể cả khi bàn đã chuyển chỗ khác. */
  private Seat seat(Guest guest, TableRef table) {
    var own = sessions.findOpenIdsConfirmedFor(guest.deviceHash(), table.id());
    return own.isEmpty()
        ? new Seat(sessions.findOpenIdAt(table.id()).orElse(null), false)
        : new Seat(own.getFirst(), true);
  }

  private Place lockOpen(UUID sessionId, UUID storeId) {
    var place = dining.lockPlace(sessionId, storeId);
    if (!place.own().open()) {
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn vừa đóng, hãy tải lại trang");
    }
    return place;
  }

  private List<RequestedLine> priced(
      UUID storeId, List<RoundLine> wanted, MenuQuotes.@Nullable Buffet buffet) {
    var quotes =
        menu.quoteForGuests(
            storeId,
            SalesChannel.QR,
            wanted.stream().map(l -> new MenuQuotes.Choice(l.itemId(), l.optionIds())).toList(),
            buffet);
    return IntStream.range(0, wanted.size())
        .mapToObj(i -> {
          var line = wanted.get(i);
          var quote = quotes.get(i);
          return new RequestedLine(
              line.itemId(),
              line.optionIds(),
              line.quantity(),
              line.note(),
              quote.name(),
              quote.details(),
              Math.multiplyExact(quote.unitPrice(), line.quantity()),
              quote.inTicket());
        })
        .toList();
  }

  private boolean mayGoStraightToKitchen(Guest guest, UUID billId, GuestRound round) {
    var rules = settings.at(round.storeId());
    int most = rules.count(Setting.QR_ITEM_QUANTITY);
    var perItem =
        round.lines().stream()
            .collect(
                Collectors.groupingBy(
                    RequestedLine::itemId, Collectors.summingInt(RequestedLine::quantity)));
    return rules.on(Setting.QR_DIRECT)
        && round.total() <= rules.amount(Setting.QR_ROUND_TOTAL)
        && perItem.values().stream().allMatch(q -> q <= most)
        && !orders.lockAccount(round.storeId(), billId).billPrinted()
        && rounds.countByGuestHashAndStatusAndDecidedByIsNullAndCreatedAtAfter(
                guest.deviceHash(),
                ApprovalStatus.APPROVED,
                Instant.now().minus(DIRECT_ROUNDS_WINDOW))
            < rules.count(Setting.QR_ROUNDS);
  }

  private void requireRoomToWait(Guest guest, TableRef table) {
    var waiting = rounds.waitingAt(table.id(), oldestWaiting(table.storeId()));
    if (waiting.stream().anyMatch(r -> r.guestHash().equals(guest.deviceHash()))) {
      throw BusinessException.conflict(
          "ROUND_WAITING", "Lượt trước của bạn còn chờ nhân viên xác nhận");
    }
    if (waiting.size() >= settings.at(table.storeId()).count(Setting.QR_TABLE_WAITING)) {
      throw BusinessException.conflict(
          "TABLE_BUSY", "Bàn này đang có nhiều lượt chờ, bạn gọi nhân viên giúp nhé");
    }
  }

  private GuestTable view(Guest guest, TableRef table) {
    var rules = settings.at(table.storeId());
    var seat = seat(guest, table);
    var session =
        seat.sessionId() == null ? null : sessions.findById(seat.sessionId()).orElse(null);
    var latest =
        rounds
            .findFirstByGuestHashAndTableIdOrderByCreatedAtDesc(guest.deviceHash(), table.id())
            .orElse(null);
    var sign = stores.signForGuests(table.storeId());
    var rate =
        tables
            .findById(session == null ? table.id() : session.tableId())
            .map(t -> clocks.rateOf(t, session))
            .orElse(HourlyRate.NONE);
    return new GuestTable(
        sign.name(),
        sign.logoId(),
        sign.address(),
        sign.phone(),
        session == null || session.tableId().equals(table.id())
            ? table.name()
            : tables.findById(session.tableId()).map(DiningTable::name).orElse(table.name()),
        sign.training(),
        session != null,
        seat.confirmed(),
        rules.on(Setting.QR_ORDER),
        rules.on(Setting.QR_DIRECT),
        orders.servicePercent(table.storeId(), session == null ? null : mainOrderId(session)),
        surcharge(table, session),
        rate.now(),
        rate.minuteStep(),
        rate.next(),
        session != null && seat.confirmed()
            ? clocks.views(session.rootId()).stream()
                .map(c ->
                    new GuestTable.GuestClock(
                        c.tableName(), c.startedAt(), c.stoppedAt(), c.amount()))
                .toList()
            : List.of(),
        latest == null ? null : ownRound(latest, seat.sessionId()),
        session == null
            ? List.of()
            : calls.findAllBySessionIdAndDoneAtIsNullOrderByKind(session.id()).stream()
                .map(TableCall::kind)
                .toList(),
        session != null && seat.confirmed() ? orders.forGuests(mainOrderId(session)) : null,
        bill(guest, table),
        session == null ? null : buffetOf(session));
  }

  private long surcharge(TableRef table, @Nullable TableSession session) {
    return session == null
        ? tables.findById(table.id()).map(DiningTable::surcharge).orElse(0L)
        : orders.surcharge(mainOrderId(session));
  }

  private Orders.@Nullable Buffet buffetOf(TableSession session) {
    var main = mainOrderId(session);
    return orders.buffets(List.of(main)).get(main);
  }

  private UUID mainOrderId(TableSession session) {
    return session.mergedInto() == null
        ? session.mainOrderId()
        : sessions
            .findById(session.mergedInto())
            .orElseThrow(BusinessException::notFound)
            .mainOrderId();
  }

  private @Nullable OwnRound ownRound(GuestRound round, @Nullable UUID openSessionId) {
    boolean recent = round.createdAt().isAfter(oldestWaiting(round.storeId()));
    boolean ended = round.sessionId() != null && !round.sessionId().equals(openSessionId);
    if (!recent && (ended || openSessionId == null)) {
      return null; // khách của lần trước, không cần nhắc lại
    }
    var state =
        switch (round.status()) {
          case PENDING -> recent && !ended ? RoundState.WAITING : RoundState.EXPIRED;
          case APPROVED -> RoundState.ACCEPTED;
          case REJECTED -> RoundState.REJECTED;
        };
    return new OwnRound(round.id(), state, round.total(), RequestedItem.of(round));
  }
}
