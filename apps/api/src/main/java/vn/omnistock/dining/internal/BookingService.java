package vn.omnistock.dining.internal;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.dining.Bookings;
import vn.omnistock.dining.internal.BookingViews.BookingRequest;
import vn.omnistock.dining.internal.BookingViews.BookingView;
import vn.omnistock.dining.internal.TableBooking.BookingStatus;
import vn.omnistock.dining.internal.TableBooking.CancelReason;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Đặt bàn trước. Quy tắc và quyền: docs/specs/DIN-4. Khóa lần đặt trước, rồi tới bàn. */
@Service
@RequiredArgsConstructor
class BookingService implements Bookings {
  private static final Role[] WRITERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  /** Sau hạn này bill đã rõ, gắn muộn có thể để lấy cọc của khách khác. */
  private static final Duration LINKABLE = Duration.ofMinutes(30);

  private final TableBookingRepository bookings;
  private final DiningTableRepository tables;
  private final TableSessionRepository sessions;
  private final DiningService dining;
  private final Orders orders;
  private final StoreDirectory stores;
  private final AuditLog audit;
  private final Settings settings;

  @Override
  @Transactional(readOnly = true)
  public boolean exists(UUID storeId, UUID bookingId) {
    return bookings.existsByIdAndStoreId(bookingId, storeId);
  }

  @Override
  @Transactional(readOnly = true)
  public List<UUID> ordersOfOthers(UUID storeId, UUID bookingId, Collection<UUID> orderIds) {
    var own =
        bookings
            .findById(bookingId)
            .map(TableBooking::sessionId)
            .flatMap(id -> sessions.findRootId(id, storeId))
            .flatMap(sessions::findById)
            .map(root -> orders.inGroup(root.mainOrderId(), orderIds))
            .orElse(List.of());
    return orderIds.stream().filter(id -> !own.contains(id)).toList();
  }

  @Transactional(readOnly = true)
  public List<BookingView> day(CurrentUser user, UUID storeId, LocalDate date) {
    user.require(DiningService.FLOOR_STAFF);
    user.requireAnyRight(Right.SEAT, Right.BOOKING);
    stores.requireAccess(user, storeId);
    Map<UUID, String> names =
        tables.findAllByStoreIdOrderByPositionAscNameAscIdAsc(storeId).stream()
            .collect(Collectors.toMap(DiningTable::id, DiningTable::name));
    return bookings.findDay(storeId, date).stream()
        .map(b ->
            BookingView.of(
                b, b.tableId() == null ? null : names.get(b.tableId()), user.role() != Role.WAITER))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<BookingView> requested(CurrentUser user, UUID storeId) {
    user.require(DiningService.FLOOR_STAFF);
    user.requireAnyRight(Right.SEAT, Right.BOOKING);
    stores.requireAccess(user, storeId);
    return bookings.findRequested(storeId, Instant.now()).stream()
        .map(b -> BookingView.of(b, null, user.role() != Role.WAITER))
        .toList();
  }

  /** Lưu một yêu cầu khách gửi từ web cũng là xác nhận yêu cầu đó. */
  @Transactional
  public BookingView save(CurrentUser user, UUID storeId, UUID id, BookingRequest request) {
    user.require(WRITERS);
    user.requireRight(Right.BOOKING);
    stores.requireAccess(user, storeId);
    var note = request.note() == null ? "" : request.note().strip();
    var wanted =
        new TableBooking.Content(
            request.guestName().strip(),
            PhoneNumber.of(request.phone()),
            request.guests(),
            request.startsAt(),
            request.minutes(),
            request.tableId(),
            note.isEmpty() ? null : note);
    var existing = bookings.lock(id, storeId).orElse(null);
    var answering = existing != null && existing.requested();
    if (existing != null && !answering) {
      if (existing.content().equals(wanted)) {
        return view(existing, user); // gửi lại
      }
      requireWaiting(existing);
    }
    if (existing != null) {
      if (!Objects.equals(existing.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa lần đặt này, hãy tải lại");
      }
    }
    if (existing == null || answering || !existing.startsAt().equals(wanted.startsAt())) {
      requireBookable(storeId, wanted.startsAt());
    }
    if (wanted.tableId() != null) {
      requireFree(storeId, id, wanted.tableId(), wanted);
    }
    var booking =
        existing == null ? new TableBooking(id, storeId, wanted, user.userId()) : existing;
    if (answering) {
      booking.confirm(wanted);
    } else {
      booking.apply(wanted);
    }
    bookings.saveAndFlush(booking);
    record(
        user,
        answering ? "BOOKING_CONFIRMED" : existing == null ? "BOOKING_CREATED" : "BOOKING_CHANGED",
        booking);
    return view(booking, user);
  }

  /**
   * Khách đã tới: mở phiên ở bàn được chọn, có thể khác bàn đã giữ.
   *
   * @param alreadySeated bàn đã mở sẵn cho khách này mà quên chọn lần đặt: gắn vào phiên đang mở
   */
  @Transactional
  public BookingView seat(
      CurrentUser user, UUID storeId, UUID id, UUID tableId, boolean alreadySeated) {
    user.require(DiningService.FLOOR_STAFF);
    user.requireRight(Right.SEAT);
    stores.requireAccess(user, storeId);
    var booking = bookings.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (booking.status() == BookingStatus.SEATED) {
      return view(booking, user); // gửi lại
    }
    requireWaiting(booking);
    if (!booking.businessDate().equals(BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict("BOOKING_NOT_TODAY", "Lần đặt này không phải của hôm nay");
    }
    var table =
        tables
            .lock(tableId, storeId)
            .filter(DiningTable::active)
            .orElseThrow(BusinessException::notFound);
    var open = sessions.findByTableIdAndClosedAtIsNull(tableId);
    if (alreadySeated) {
      var session =
          open.orElseThrow(
              () -> BusinessException.conflict("TABLE_EMPTY", table.name() + " chưa có khách"));
      requireLinkable(user, table, session);
      booking.seat(session, user.userId());
      dining.expect(user, session, booking.guests());
      record(user, "BOOKING_LINKED", booking);
      return view(booking, user);
    }
    if (open.isPresent()) {
      throw BusinessException.conflict("TABLE_OCCUPIED", table.name() + " đang có khách");
    }
    var session = dining.start(user, UUID.randomUUID(), table);
    booking.seat(session, user.userId());
    dining.expect(user, session, booking.guests());
    record(user, "BOOKING_SEATED", booking);
    return view(booking, user);
  }

  private void requireLinkable(CurrentUser user, DiningTable table, TableSession session) {
    if (bookings.existsBySessionId(session.id())) {
      throw BusinessException.conflict(
          "TABLE_ALREADY_LINKED", table.name() + " đã gắn với một lần đặt khác");
    }
    var late = session.openedAt().plus(LINKABLE).isBefore(Instant.now());
    if (late && user.role() != Role.OWNER && user.role() != Role.MANAGER) {
      throw BusinessException.conflict(
          "TABLE_OPENED_LONG_AGO",
          table.name()
              + " đã mở quá "
              + LINKABLE.toMinutes()
              + " phút, nhờ quản lý gắn lần đặt này");
    }
  }

  /**
   * @param reason lý do hủy; trống là khách không tới
   */
  @Transactional
  public BookingView end(CurrentUser user, UUID storeId, UUID id, @Nullable CancelReason reason) {
    user.require(WRITERS);
    user.requireRight(Right.BOOKING);
    stores.requireAccess(user, storeId);
    var booking = bookings.lock(id, storeId).orElseThrow(BusinessException::notFound);
    var outcome = reason == null ? BookingStatus.NO_SHOW : BookingStatus.CANCELLED;
    if (booking.status() == outcome && booking.reason() == reason) {
      return view(booking, user); // gửi lại
    }
    if (!booking.requested() || reason == null) { // yêu cầu chưa trả lời thì chỉ từ chối được
      requireWaiting(booking);
    }
    if (reason != null) {
      booking.cancel(reason, user.userId());
    } else {
      if (booking.startsAt().isAfter(Instant.now())) {
        throw BusinessException.conflict("BOOKING_NOT_DUE", "Chưa tới giờ hẹn của khách");
      }
      booking.noShow(user.userId());
    }
    record(user, reason == null ? "BOOKING_NO_SHOW" : "BOOKING_CANCELLED", booking);
    return view(booking, user);
  }

  /** Khóa bàn rồi mới kiểm, để hai người không cùng giữ một bàn. */
  private void requireFree(UUID storeId, UUID id, UUID tableId, TableBooking.Content wanted) {
    var table =
        tables
            .lock(tableId, storeId)
            .filter(DiningTable::active)
            .orElseThrow(BusinessException::notFound);
    var end = wanted.startsAt().plus(Duration.ofMinutes(wanted.minutes()));
    if (bookings.overlaps(tableId, id, wanted.startsAt(), end)) {
      throw BusinessException.conflict(
          "TABLE_BOOKED", table.name() + " đã có khách đặt trong khoảng giờ này");
    }
  }

  private void requireBookable(UUID storeId, Instant startsAt) {
    var farthest = settings.at(storeId).time(Setting.BOOKING_AHEAD);
    var now = Instant.now();
    if (startsAt.isBefore(now) || startsAt.isAfter(now.plus(farthest))) {
      throw BusinessException.invalid(
          "INVALID_TIME", "Giờ tới phải sau bây giờ và trong vòng " + farthest.toDays() + " ngày");
    }
  }

  private static void requireWaiting(TableBooking booking) {
    if (!booking.waiting()) {
      throw BusinessException.conflict("BOOKING_ENDED", "Lần đặt này đã xong, không đổi được");
    }
  }

  private BookingView view(TableBooking booking, CurrentUser user) {
    bookings.flush(); // để trả đúng phiên bản mới
    var table = booking.tableId() == null ? null : tables.findById(booking.tableId()).orElse(null);
    return BookingView.of(booking, table == null ? null : table.name(), user.role() != Role.WAITER);
  }

  /** Không đưa tên, số điện thoại, ghi chú của khách vào nhật ký. */
  private void record(CurrentUser user, String action, TableBooking booking) {
    var payload = new HashMap<String, Object>();
    payload.put("bookingId", booking.id());
    payload.put("storeId", booking.storeId());
    payload.put("guests", booking.guests());
    payload.put("startsAt", booking.startsAt());
    if (booking.tableId() != null) {
      payload.put("tableId", booking.tableId());
    }
    if (booking.reason() != null) {
      payload.put("reason", booking.reason());
    }
    audit.record(user.userId(), action, payload);
  }
}
