package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.dining.internal.DiningService.Place;
import vn.omnistock.dining.internal.GuestRequests.WaitingCall;
import vn.omnistock.dining.internal.GuestRequests.WaitingRound;
import vn.omnistock.dining.internal.GuestTable.RequestedItem;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Phía nhân viên của việc khách tự gọi món. Quy tắc và quyền: docs/specs/DIN-2. */
@Service
@RequiredArgsConstructor
class GuestDeskService {
  /** {@code code} null: bàn chưa từng tạo mã. */
  record TableCode(UUID tableId, String area, String name, @Nullable String code) {}

  private final DiningService dining;
  private final DiningTableRepository tables;
  private final TableSessionRepository sessions;
  private final GuestRoundRepository rounds;
  private final TableCallRepository calls;
  private final Orders orders;
  private final StoreDirectory stores;
  private final AuditLog audit;
  private final Settings settings;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public GuestRequests waiting(CurrentUser user, UUID storeId) {
    requireFloorStaff(user, storeId);
    var waiting = rounds.waitingIn(storeId, oldestWaiting(storeId));
    var open = calls.findAllByStoreIdAndDoneAtIsNullOrderByCreatedAtAscIdAsc(storeId);
    var sessionTables =
        sessions
            .findAllById(
                Stream.concat(
                        waiting.stream().map(GuestRound::sessionId),
                        open.stream().map(TableCall::sessionId))
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(TableSession::id, TableSession::tableId));
    Map<UUID, DiningTable> byId =
        tables
            .findAllById(
                Stream.concat(
                        waiting.stream().map(GuestRound::tableId), sessionTables.values().stream())
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(DiningTable::id, Function.identity()));
    return new GuestRequests(
        waiting.stream()
            .map(r ->
                new WaitingRound(
                    r.id(),
                    name(byId, whereNow(r, sessionTables)),
                    r.sessionId(),
                    r.total(),
                    r.createdAt(),
                    RequestedItem.of(r)))
            .toList(),
        open.stream()
            .map(c ->
                new WaitingCall(
                    c.id(),
                    name(byId, sessionTables.get(c.sessionId())),
                    c.sessionId(),
                    c.kind(),
                    c.createdAt()))
            .toList());
  }

  private Instant oldestWaiting(UUID storeId) {
    return Instant.now().minus(settings.at(storeId).time(Setting.QR_ROUND_WAITS));
  }

  /** Nhận thì món xuống bếp và điện thoại đó được gọi thẳng tới khi đóng bàn. */
  @Transactional
  public void decide(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    requireFloorStaff(user, storeId);
    user.requireRight(Right.GUEST_ROUND);
    var place = rounds.findPlace(id, storeId).orElseThrow(BusinessException::notFound);
    var sessionId =
        place.sessionId() != null
            ? place.sessionId()
            : sessions.findOpenIdAt(place.tableId()).orElse(null);
    var seat = sessionId == null ? null : dining.lockPlace(sessionId, storeId);
    var table = tables.lock(place.tableId(), storeId).orElseThrow(BusinessException::notFound);
    var round = rounds.findById(id).orElseThrow(BusinessException::notFound);

    var wanted = ApprovalStatus.of(approve);
    if (round.status() != ApprovalStatus.PENDING) {
      if (round.status() == wanted) {
        return;
      }
      throw BusinessException.conflict("ALREADY_DECIDED", "Người khác đã xử lý lượt này");
    }
    if (seat == null && round.sessionId() != null) {
      // Bàn vừa được mở giữa lúc ta tìm và lúc ta khóa; khóa phiên bây giờ là sai thứ tự.
      throw BusinessException.conflict("TABLE_CHANGED", "Bàn vừa được mở, hãy bấm lại");
    }
    if (round.createdAt().isBefore(oldestWaiting(storeId))
        || (seat != null && !seat.own().open())) {
      throw BusinessException.conflict("ROUND_EXPIRED", "Lượt này đã hết hiệu lực");
    }
    if (!approve) {
      round.reject(user.userId());
      return;
    }
    if (seat == null) {
      if (!table.active()) {
        throw BusinessException.conflict("TABLE_CHANGED", "Bàn này đã ngừng dùng");
      }
      var opened = dining.start(user, UUID.randomUUID(), table);
      seat = new Place(opened, opened);
    }
    orders.sendAgreedRound(
        user.userId(),
        storeId,
        dining.billOf(seat),
        id,
        round.roundLines(),
        round.agreed(),
        round.createdAt());
    round.approve(seat.own().id(), user.userId());
  }

  @Transactional
  public void finishCall(CurrentUser user, UUID storeId, UUID id) {
    requireFloorStaff(user, storeId);
    user.requireRight(Right.GUEST_ROUND);
    calls.lock(id, storeId).orElseThrow(BusinessException::notFound).done(user.userId());
  }

  @Transactional(readOnly = true)
  public List<TableCode> codes(CurrentUser user, UUID storeId) {
    requireManager(user, storeId);
    return tables.findAllByStoreIdOrderByPositionAscNameAscIdAsc(storeId).stream()
        .filter(DiningTable::active)
        .map(t -> code(user, t))
        .toList();
  }

  /**
   * Thay mã {@code replaces} (null: chưa có mã) bằng mã mới. Mã đó không còn dùng nữa thì trả mã
   * hiện tại, nên bấm lại không làm hỏng tờ QR vừa in.
   */
  @Transactional
  public TableCode replaceCode(
      CurrentUser user, UUID storeId, UUID tableId, @Nullable String replaces) {
    requireManager(user, storeId);
    var table =
        tables
            .lock(tableId, storeId)
            .filter(DiningTable::active)
            .orElseThrow(BusinessException::notFound);
    var before = code(user, table);
    if (!Objects.equals(before.code(), replaces)) {
      return before;
    }
    table.useQrSecret(PublicCode.newSecret());
    audit.record(
        user.userId(),
        "TABLE_QR_CHANGED",
        Map.of("tableId", tableId, "name", table.name(), "first", replaces == null));
    return code(user, table);
  }

  private void requireFloorStaff(CurrentUser user, UUID storeId) {
    user.require(DiningService.FLOOR_STAFF);
    stores.requireAccess(user, storeId);
  }

  private void requireManager(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.TABLE_SETUP);
    stores.requireAccess(user, storeId);
  }

  private static TableCode code(CurrentUser user, DiningTable table) {
    var secret = table.qrSecret();
    return new TableCode(
        table.id(),
        table.area(),
        table.name(),
        secret == null ? null : new PublicCode(user.tenantId(), secret).text());
  }

  /** Khách có thể đã chuyển bàn sau khi quét. */
  private static UUID whereNow(GuestRound round, Map<UUID, UUID> sessionTables) {
    return round.sessionId() == null
        ? round.tableId()
        : sessionTables.getOrDefault(round.sessionId(), round.tableId());
  }

  private static String name(Map<UUID, DiningTable> tables, @Nullable UUID id) {
    var table = id == null ? null : tables.get(id);
    return table == null ? "" : table.name();
  }
}
