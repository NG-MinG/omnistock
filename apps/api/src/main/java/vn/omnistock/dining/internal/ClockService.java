package vn.omnistock.dining.internal;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.dining.internal.DiningService.Place;
import vn.omnistock.dining.internal.TableSession.SessionView;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Dừng, chạy tiếp và sửa đồng hồ của bàn. Quy tắc: docs/specs/DIN-5-tinh-gio. */
@Service
@RequiredArgsConstructor
class ClockService {
  private final DiningService dining;
  private final TableClocks clocks;
  private final TableClockRepository repository;
  private final Orders orders;
  private final StoreDirectory stores;
  private final AuditLog audit;

  private record Found(Place place, TableClock clock) {}

  /** Đồng hồ đã dừng thì không đổi gì. */
  @Transactional
  public SessionView stop(CurrentUser user, UUID storeId, UUID sessionId, UUID id) {
    user.require(DiningService.FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    var found = lock(user, storeId, sessionId, id);
    var clock = found.clock();
    if (clock.running()) {
      clocks.stop(user, found.place().own(), clock, dining.billOf(found.place()), false);
    }
    return dining.view(found.place().root());
  }

  /** Khách chưa về. Đã thu tiền lượt này thì tính lượt mới từ bây giờ. */
  @Transactional
  public SessionView resume(CurrentUser user, UUID storeId, UUID sessionId, UUID id) {
    user.require(DiningService.FLOOR_STAFF);
    user.requireRight(Right.TABLE);
    var found = lock(user, storeId, sessionId, id);
    var clock = found.clock();
    if (repository.findBySessionIdAndStoppedAtIsNull(clock.sessionId()).isPresent()) {
      return dining.view(found.place().root()); // gửi lại, hoặc người khác vừa bấm
    }
    if (!found.place().own().open()) {
      throw BusinessException.conflict("SESSION_CLOSED", "Bàn này đã đóng");
    }
    if (clock.exact()
        || !repository
            .findFirstBySessionIdOrderByStartedAtDesc(clock.sessionId())
            .map(TableClock::id)
            .equals(Optional.of(id))) {
      throw BusinessException.conflict("CLOCK_MOVED", "Khách đã sang bàn khác, không chạy tiếp");
    }
    var bill = Objects.requireNonNull(clock.orderId());
    boolean fromStart = orders.takeBackTime(bill, clock.amount());
    if (fromStart) {
      clock.resume();
    } else {
      repository.save(clock.again());
    }
    repository.flush();
    audit.record(
        user.userId(),
        "TABLE_CLOCK_RESUMED",
        Map.of("sessionId", clock.sessionId(), "clockId", id, "fromStart", fromStart));
    return dining.view(found.place().root());
  }

  /** Nhân viên quên bấm dừng: chỉ sửa sớm hơn. */
  @Transactional
  public SessionView correct(
      CurrentUser user, UUID storeId, UUID sessionId, UUID id, Instant endedAt, String reason) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.CLOCK);
    var found = lock(user, storeId, sessionId, id);
    var clock = found.clock();
    var end = endedAt.truncatedTo(ChronoUnit.MICROS);
    var before = clock.stoppedAt();
    if (end.equals(before)) {
      return dining.view(found.place().root());
    }
    var latest = before == null ? Instant.now() : before;
    if (end.isBefore(clock.startedAt()) || end.isAfter(latest)) {
      throw BusinessException.invalid(
          "CLOCK_END_INVALID",
          "Giờ kết thúc phải từ lúc bắt đầu tới " + (before == null ? "bây giờ" : "lúc đã dừng"));
    }
    long charged = clock.amount();
    var carried = clock.orderId();
    var bill = carried == null ? dining.billOf(found.place()) : carried;
    var cost = clock.endAt(end, user.userId(), bill);
    orders.changeTime(bill, cost.amount() - charged);
    audit.record(
        user.userId(),
        "TABLE_CLOCK_CORRECTED",
        Map.of(
            "sessionId",
            clock.sessionId(),
            "clockId",
            id,
            "orderId",
            bill,
            "from",
            Map.of("endedAt", before == null ? "" : before, "amount", charged),
            "to",
            Map.of("endedAt", end, "amount", cost.amount()),
            "reason",
            reason));
    return dining.view(found.place().root());
  }

  /** {@code sessionId}: phiên của bàn chính hoặc của chính bàn có đồng hồ. */
  private Found lock(CurrentUser user, UUID storeId, UUID sessionId, UUID id) {
    stores.requireAccess(user, storeId);
    var place = dining.lockPlace(sessionId, storeId);
    var clock = repository.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound);
    var owner =
        clock.sessionId().equals(place.own().id())
            ? place
            : dining.lockPlace(clock.sessionId(), storeId);
    if (!owner.root().id().equals(place.root().id())) {
      throw BusinessException.notFound();
    }
    return new Found(owner, clock);
  }
}
