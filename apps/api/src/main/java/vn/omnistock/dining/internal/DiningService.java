package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.LongUnaryOperator;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.TimePricing;
import vn.omnistock.dining.internal.TableSession.SessionView;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.SetupProgress;
import vn.omnistock.tenancy.StoreDirectory;

/** Bàn và phiên bàn. Quy tắc và quyền: docs/specs/DIN-1. */
@Service
@RequiredArgsConstructor
class DiningService {
  static final Role[] FLOOR_STAFF = {Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER};

  private final DiningTableRepository tables;
  private final TableSessionRepository sessions;
  private final GuestRoundRepository guestRounds;
  private final TableCallRepository calls;
  private final TableBookingRepository bookings;
  private final Orders orders;
  private final StoreDirectory stores;
  private final TableClocks clocks;
  private final TimePricing timePricing;
  private final AuditLog audit;
  private final Settings settings;
  private final SetupProgress progress;
  private final ConfigHistory config;

  @Transactional(readOnly = true)
  public List<TableView> tables(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    stores.requireAccess(user, storeId);
    return tables.findAllByStoreIdOrderByPositionAscNameAscIdAsc(storeId).stream()
        .map(DiningTable::view)
        .toList();
  }

  @Transactional
  public TableView saveTable(CurrentUser user, UUID storeId, UUID id, TableView request) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.TABLE_SETUP);
    stores.requireAccess(user, storeId);
    config.lock(ConfigKey.TABLES, storeId);
    var existing = tables.lock(id, storeId);
    var table = existing.orElseGet(() -> new DiningTable(id, storeId));
    @Nullable TableView before = existing.map(DiningTable::view).orElse(null);
    var wanted = request.normalized(id, table, before == null ? null : before.version());
    if (before != null) {
      if (before.equals(wanted)) {
        return before;
      }
      if (!Objects.equals(before.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa bàn này, hãy tải lại");
      }
    }
    if (wanted.active()
        && tables.existsByStoreIdAndActiveTrueAndNameIgnoreCaseAndIdNot(
            storeId, wanted.name(), id)) {
      throw BusinessException.conflict("TABLE_NAME_TAKEN", "Đã có bàn tên " + wanted.name());
    }
    if (!wanted.active() && sessions.findByTableIdAndClosedAtIsNull(id).isPresent()) {
      throw BusinessException.conflict("TABLE_OCCUPIED", "Bàn đang có khách, chưa ngừng dùng được");
    }
    if (!wanted.active() && bookings.anyWaitingAt(id, BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict(
          "TABLE_BOOKED", "Bàn còn khách đặt, hãy chuyển khách sang bàn khác trước");
    }
    table.apply(wanted);
    var after = tables.saveAndFlush(table).view();
    progress.reached(SetupProgress.Step.TABLES_ADDED);
    audit.record(
        user.userId(),
        before == null ? "TABLE_CREATED" : "TABLE_CHANGED",
        before == null
            ? Map.of("storeId", storeId, "to", after)
            : Map.of("storeId", storeId, "from", before, "to", after));
    return after;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<FloorTable> floor(CurrentUser user, UUID storeId) {
    user.require(FLOOR_STAFF);
    stores.requireAccess(user, storeId);
    var open = sessions.findAllByStoreIdAndClosedAtIsNull(storeId);
    Map<UUID, TableSession> byTable =
        open.stream().collect(Collectors.toMap(TableSession::tableId, Function.identity()));
    Map<UUID, UUID> tableOf =
        open.stream().collect(Collectors.toMap(TableSession::id, TableSession::tableId));
    var mainBills =
        open.stream().filter(s -> s.mergedInto() == null).map(TableSession::mainOrderId).toList();
    var summaries = orders.summaries(mainBills);
    var guests = orders.guests(mainBills);
    var buffets = orders.buffets(mainBills);
    var timed = clocks.latest(storeId);
    var rates = timePricing.now(storeId);
    var all = tables.findAllByStoreIdOrderByPositionAscNameAscIdAsc(storeId);
    Map<UUID, String> names =
        all.stream().collect(Collectors.toMap(DiningTable::id, DiningTable::name));
    var now = Instant.now();
    Map<UUID, FloorTable.ComingGuest> coming =
        bookings
            .soon(
                storeId,
                BusinessDay.of(now),
                now.plus(settings.at(storeId).time(Setting.BOOKING_SHOWN)))
            .stream()
            .collect(
                Collectors.toMap(
                    b -> Objects.requireNonNull(b.tableId()),
                    b ->
                        new FloorTable.ComingGuest(b.id(), b.guestName(), b.guests(), b.startsAt()),
                    (first, later) -> first));
    return all.stream()
        .filter(DiningTable::active)
        .map(t -> {
          var session = byTable.get(t.id());
          return session != null && session.mergedInto() != null
              ? FloorTable.joined(t, session, names.get(tableOf.get(session.mergedInto())), rates)
              : onFloor(t, session, summaries, guests, buffets, rates);
        })
        .map(t -> t.expecting(coming.get(t.id())))
        .map(t -> {
          var session = byTable.get(t.id());
          var clock = session == null ? null : timed.get(session.id());
          return clock == null ? t : t.timedBy(clock);
        })
        .toList();
  }

  @Transactional(readOnly = true)
  public SessionView session(CurrentUser user, UUID storeId, UUID id) {
    user.require(FLOOR_STAFF);
    stores.requireAccess(user, storeId);
    return view(sessions.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound));
  }

  /** Bàn đang có phiên thì trả phiên đó: hai người cùng bấm mở sẽ vào chung một phiên. */
  @Transactional
  public SessionView openSession(CurrentUser user, UUID storeId, UUID id, UUID tableId) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var table = activeTable(storeId, tableId);
    var known =
        sessions
            .findByIdAndStoreId(id, storeId)
            .or(() -> sessions.findByTableIdAndClosedAtIsNull(tableId));
    if (known.isPresent()) {
      return view(known.get());
    }
    return view(start(user, id, table));
  }

  /** Nơi gọi đã kiểm quyền, đã khóa bàn và biết chắc bàn đang trống. */
  @Transactional(propagation = Propagation.MANDATORY)
  public TableSession start(CurrentUser user, UUID id, DiningTable table) {
    var orderId = UUID.randomUUID();
    orders.open(user, table.storeId(), orderId, table.name(), table.surcharge());
    var session = sessions.saveAndFlush(new TableSession(id, table, orderId, user.userId()));
    clocks.start(session, table);
    guestRounds.attach(table.id(), id);
    return session;
  }

  /** Số khách của cả bàn, trống để xóa (docs/specs/DIN-7); bàn có vé mà bớt thì cần lý do. */
  @Transactional
  public SessionView countGuests(
      CurrentUser user, UUID storeId, UUID id, @Nullable Integer guests, @Nullable String reason) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var root = lockPlace(id, storeId).root();
    if (!root.open()) {
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn này đã đóng");
    }
    orders.seat(user, root.mainOrderId(), guests, reason);
    return view(root);
  }

  /**
   * Điền số khách của lần đặt nếu bàn chưa ghi. Nơi gọi đang giữ khóa bàn nên không ai gộp bàn này
   * đi được; khóa thêm phiên ở đây sẽ ngược thứ tự. Bàn đã gộp thì thôi, số khách ở bàn chính.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void expect(CurrentUser user, TableSession session, int guests) {
    if (session.mergedInto() != null) {
      return;
    }
    var main = session.mainOrderId();
    if (!orders.guests(List.of(main)).containsKey(main)) {
      orders.seat(user, main, guests, null);
    }
  }

  @Transactional
  public SessionView moveSession(CurrentUser user, UUID storeId, UUID id, UUID tableId) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var session = sessions.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (session.tableId().equals(tableId)) {
      return view(session);
    }
    requireNotJoined(session);
    if (!session.open()) {
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn này đã đóng");
    }
    var table = activeTable(storeId, tableId);
    if (sessions.findByTableIdAndClosedAtIsNull(tableId).isPresent()) {
      throw BusinessException.conflict("TABLE_OCCUPIED", table.name() + " đang có khách");
    }
    var from = tables.findById(session.tableId()).orElseThrow(BusinessException::notFound);
    long more = session.moveTo(table);
    orders.relabel(user, session.mainOrderId(), from.name(), table.name());
    addSurcharge(user, session, more, table);
    clocks.moved(user, session, table, billOf(new Place(session, session)));
    return view(session);
  }

  /** {@code shortReason}: vì sao vé buffet ít hơn số khách (docs/specs/DIN-9). */
  @Transactional
  public SessionView closeSession(
      CurrentUser user, UUID storeId, UUID id, @Nullable String shortReason) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var session = sessions.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (session.open()) {
      requireNotJoined(session);
      requireStopped(session, user);
      orders.close(user, session.mainOrderId(), shortReason);
      endAll(session, user);
    }
    return view(session);
  }

  /** Khách về trước. Bill cuối cùng đóng thì bàn đóng theo. */
  @Transactional
  public SessionView closeBill(
      CurrentUser user, UUID storeId, UUID id, UUID orderId, @Nullable String shortReason) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var root = lockPlace(id, storeId).root();
    if (!orders.closeBill(user, root.mainOrderId(), orderId, shortReason) && root.open()) {
      requireStopped(root, user);
      endAll(root, user);
    }
    return view(root);
  }

  /**
   * Gộp bàn {@code tableId} vào phiên {@code id}.
   *
   * @param expected phiên người bấm đang thấy ở bàn đó, null nếu thấy bàn trống. Bàn đã khác đi thì
   *     dừng lại, để không dồn nhầm bill của khách vừa ngồi xuống.
   */
  @Transactional
  public SessionView joinTable(
      CurrentUser user,
      UUID storeId,
      UUID id,
      UUID tableId,
      @Nullable UUID expected,
      boolean oneBill) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var otherId = sessions.findOpenIdAt(tableId).orElse(null);
    if (id.equals(otherId)) {
      throw BusinessException.invalid("SAME_TABLE", "Hãy chọn một bàn khác");
    }
    if (otherId != null) {
      var otherRoot =
          sessions.findRootId(otherId, storeId).orElseThrow(BusinessException::notFound);
      if (otherRoot.equals(id)) {
        return view(sessions.lock(id, storeId).orElseThrow(BusinessException::notFound)); // gửi lại
      }
      if (!otherRoot.equals(otherId)) {
        throw joinedElsewhere();
      }
    }
    // Hai phiên khóa theo thứ tự ID, để A gộp B và B gộp A cùng lúc không khóa chết nhau.
    Map<UUID, TableSession> locked =
        Stream.of(id, otherId)
            .filter(Objects::nonNull)
            .sorted()
            .map(s -> sessions.lock(s, storeId).orElseThrow(BusinessException::notFound))
            .collect(Collectors.toMap(TableSession::id, Function.identity()));
    var root = Objects.requireNonNull(locked.get(id));
    var table = activeTable(storeId, tableId);
    if (!Objects.equals(sessions.findOpenIdAt(tableId).orElse(null), otherId)) {
      throw tableChanged();
    }
    if (!root.open()) {
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn này đã đóng");
    }
    requireNotJoined(root);
    var other = otherId == null ? null : locked.get(otherId);
    if (other != null) {
      requireNotJoined(other);
    }
    if (!Objects.equals(expected, otherId)) {
      throw tableChanged();
    }
    if (other == null) {
      var joined = sessions.saveAndFlush(new TableSession(table, root, user.userId()));
      clocks.start(joined, table);
      guestRounds.attach(tableId, joined.id());
      addSurcharge(user, root, table.surcharge(), table);
      audit.record(
          user.userId(),
          "EMPTY_TABLE_JOINED",
          Map.of("sessionId", id, "tableId", tableId, "name", table.name()));
    } else {
      sessions.findAllByMergedIntoAndClosedAtIsNull(other.id()).forEach(s -> s.joinTo(root));
      other.joinTo(root);
      other.carry(orders.join(user, root.mainOrderId(), other.mainOrderId(), oneBill));
      sessions.flush();
    }
    return view(root);
  }

  /**
   * Bàn gộp ra lại thành bàn riêng, mang theo bill {@code orderId}; null thì bàn thành trống. Trả
   * phiên của bàn chính.
   */
  @Transactional
  public SessionView separateTable(
      CurrentUser user, UUID storeId, UUID id, @Nullable UUID orderId) {
    user.require(FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    stores.requireAccess(user, storeId);
    var place = lockPlace(id, storeId);
    var session = place.own();
    if (session == place.root()) {
      if (orderId != null && orderId.equals(session.orderId())) {
        return view(session); // gửi lại
      }
      throw BusinessException.conflict("TABLE_CHANGED", "Bàn này không còn gộp với bàn nào");
    }
    if (!session.open()) {
      if (orderId == null) {
        return view(place.root()); // gửi lại
      }
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn này đã đóng");
    }
    var table = tables.findById(session.tableId()).orElseThrow(BusinessException::notFound);
    if (orderId == null) {
      clocks.left(user, session, billOf(place));
      end(session, user);
      session.leaveBill();
      audit.record(
          user.userId(),
          "EMPTY_TABLE_SEPARATED",
          Map.of("sessionId", place.root().id(), "tableId", table.id(), "name", table.name()));
      clocks.closed(session);
    } else {
      if (orderId.equals(place.root().orderId())) {
        throw BusinessException.conflict("MAIN_BILL", "Bill chính ở lại với bàn chính");
      }
      if (sessions.existsByOrderIdAndIdNot(orderId, id)) {
        throw BusinessException.conflict("BILL_TAKEN", "Bill này đang theo một bàn khác");
      }
      orders.separate(user, place.root().mainOrderId(), orderId, table.name());
      session.standAlone(orderId);
      sessions.flush();
      // Khách ở bàn chính đã trả xong và đóng bill, chỉ còn bàn vừa tách ra.
      if (!orders.anyOpen(place.root().mainOrderId())) {
        requireStopped(place.root(), user);
        endAll(place.root(), user);
      }
    }
    sessions.flush();
    return view(place.root());
  }

  /** Phiên của bàn khách đang ngồi, và phiên của bàn chính nếu bàn đó đang gộp. */
  record Place(TableSession own, TableSession root) {}

  /** Khóa phiên bàn chính: mọi việc gộp, tách, đóng, gọi món đều đi qua khóa này. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Place lockPlace(UUID id, UUID storeId) {
    var rootId = sessions.findRootId(id, storeId).orElseThrow(BusinessException::notFound);
    var root = sessions.lock(rootId, storeId).orElseThrow(BusinessException::notFound);
    var own =
        rootId.equals(id) ? root : sessions.findById(id).orElseThrow(BusinessException::notFound);
    if (!own.rootId().equals(rootId)) {
      throw tableChanged();
    }
    return new Place(own, root);
  }

  /** Món gọi ở bàn này vào bill nào: bill riêng của bàn nếu còn mở, không thì bill của nhóm. */
  @Transactional(propagation = Propagation.MANDATORY)
  public UUID billOf(Place place) {
    return orders.receivingBill(place.root().mainOrderId(), place.own().orderId());
  }

  private DiningTable activeTable(UUID storeId, UUID tableId) {
    return tables
        .lock(tableId, storeId)
        .filter(DiningTable::active)
        .orElseThrow(BusinessException::notFound);
  }

  /** Hỏi bàn gộp thì trả bàn chính. */
  SessionView view(TableSession session) {
    var root =
        session.mergedInto() == null
            ? session
            : sessions.findById(session.mergedInto()).orElseThrow(BusinessException::notFound);
    var joined = sessions.findAllByMergedIntoAndClosedAtIsNull(root.id());
    Map<UUID, DiningTable> byId =
        tables
            .findAllById(
                Stream.concat(Stream.of(root), joined.stream()).map(TableSession::tableId).toList())
            .stream()
            .collect(Collectors.toMap(DiningTable::id, Function.identity()));
    return root.view(
        Objects.requireNonNull(byId.get(root.tableId())),
        orders.receivingBill(root.mainOrderId(), null),
        orders.guests(List.of(root.mainOrderId())).get(root.mainOrderId()),
        joined.stream()
            .map(s ->
                new TableSession.JoinedTable(
                    s.id(),
                    s.tableId(),
                    Objects.requireNonNull(byId.get(s.tableId())).name(),
                    s.orderId()))
            .sorted(Comparator.comparing(TableSession.JoinedTable::tableName))
            .toList(),
        orders.closedBills(root.mainOrderId()),
        clocks.views(root.id()),
        root.open() ? orders.buffets(List.of(root.mainOrderId())).get(root.mainOrderId()) : null);
  }

  private void endAll(TableSession root, CurrentUser user) {
    var closing = group(root);
    closing.forEach(s -> end(s, user));
    closing.forEach(clocks::closed);
  }

  private void requireStopped(TableSession root, CurrentUser user) {
    clocks.requireStopped(user, group(root), billOf(new Place(root, root)));
  }

  /** Bàn chính và mọi bàn đang gộp vào nó. */
  private List<TableSession> group(TableSession root) {
    return Stream.concat(
            Stream.of(root), sessions.findAllByMergedIntoAndClosedAtIsNull(root.id()).stream())
        .toList();
  }

  private void end(TableSession session, CurrentUser user) {
    session.close(user.userId());
    calls
        .findAllBySessionIdAndDoneAtIsNullOrderByKind(session.id())
        .forEach(c -> c.done(user.userId()));
  }

  private void addSurcharge(CurrentUser user, TableSession root, long amount, DiningTable table) {
    if (amount > 0) {
      orders.addSurcharge(user, root.mainOrderId(), amount, table.name());
    }
  }

  private static void requireNotJoined(TableSession session) {
    if (session.mergedInto() != null) {
      throw joinedElsewhere();
    }
  }

  private static BusinessException joinedElsewhere() {
    return BusinessException.conflict(
        "TABLE_JOINED", "Bàn này đang gộp với bàn khác, hãy tách ra trước");
  }

  private static BusinessException tableChanged() {
    return BusinessException.conflict("TABLE_CHANGED", "Bàn vừa thay đổi, hãy xem lại rồi bấm lại");
  }

  private static FloorTable onFloor(
      DiningTable table,
      @Nullable TableSession session,
      Map<UUID, Orders.Summary> summaries,
      Map<UUID, Integer> guests,
      Map<UUID, Orders.Buffet> buffets,
      LongUnaryOperator rates) {
    var order = session == null ? null : summaries.get(session.mainOrderId());
    if (session == null || order == null) {
      return new FloorTable(
          table.id(),
          table.area(),
          table.name(),
          table.surcharge(),
          rates.applyAsLong(table.hourlyRate()),
          null,
          null,
          null,
          null,
          0,
          false,
          0,
          0,
          0,
          0,
          0,
          false,
          null,
          null,
          null);
    }
    return new FloorTable(
        table.id(),
        table.area(),
        table.name(),
        table.surcharge(),
        rates.applyAsLong(table.hourlyRate()),
        session.id(),
        session.openedAt(),
        guests.get(session.mainOrderId()),
        null,
        order.bills(),
        order.ordered(),
        order.total(),
        order.due(),
        order.waiting(),
        order.ready(),
        order.pendingCancels(),
        order.billPrinted(),
        null,
        null,
        buffets.get(session.mainOrderId()));
  }
}
