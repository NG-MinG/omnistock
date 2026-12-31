package vn.omnistock.appointment.internal;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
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
import vn.omnistock.appointment.internal.Appointment.AppointmentCancelReason;
import vn.omnistock.appointment.internal.Appointment.AppointmentStatus;
import vn.omnistock.appointment.internal.Appointment.Booked;
import vn.omnistock.appointment.internal.AppointmentViews.AppointmentRequest;
import vn.omnistock.appointment.internal.AppointmentViews.AppointmentView;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Lịch hẹn. Quy tắc và quyền: docs/specs/SVC-1. Khóa lịch hẹn trước, rồi tới người làm. */
@Service
@RequiredArgsConstructor
class AppointmentBook {
  static final Role[] DESK = {Role.OWNER, Role.MANAGER, Role.CASHIER};
  private static final Duration FARTHEST = Duration.ofDays(180);

  private final AppointmentRepository appointments;
  private final ServiceWorkerRepository workers;
  private final MenuQuotes menu;
  private final StoreDirectory stores;
  private final Orders orders;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<AppointmentView> day(CurrentUser user, UUID storeId, LocalDate date) {
    requireDesk(user, storeId);
    Map<UUID, String> names =
        workers.findStaff(storeId).stream()
            .collect(Collectors.toMap(ServiceWorker::id, ServiceWorker::name));
    var found = appointments.findDay(storeId, date);
    var sales = orders.ofAppointments(found.stream().map(Appointment::id).toList());
    return found.stream()
        .map(a ->
            AppointmentView.of(
                a, a.workerId() == null ? null : names.get(a.workerId()), sales.get(a.id())))
        .toList();
  }

  @Transactional
  public AppointmentView save(CurrentUser user, UUID storeId, UUID id, AppointmentRequest request) {
    requireDesk(user, storeId);
    var note = request.note() == null ? "" : request.note().strip();
    var wanted =
        new Appointment.Content(
            request.guestName().strip(),
            PhoneNumber.of(request.phone()),
            request.startsAt(),
            request.minutes(),
            request.workerId(),
            note.isEmpty() ? null : note);
    var existing = appointments.lock(id, storeId).orElse(null);
    // Dịch vụ không đổi thì giữ tên cũ, kể cả khi nó đã ngừng bán.
    var kept =
        existing != null
                && existing.services().stream()
                    .map(Booked::itemId)
                    .toList()
                    .equals(request.serviceIds())
            ? existing.services()
            : null;
    if (existing != null) {
      if (kept != null && existing.content().equals(wanted)) {
        return view(existing); // gửi lại
      }
      requireWaiting(existing);
      if (!Objects.equals(existing.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa lịch này, hãy tải lại");
      }
    }
    if (existing == null || !existing.startsAt().equals(wanted.startsAt())) {
      requireBookable(wanted.startsAt());
    }
    var services = kept != null ? kept : servicesOf(storeId, request.serviceIds());
    if (wanted.workerId() != null) {
      requireFree(storeId, id, wanted.workerId(), wanted);
    }
    var appointment = existing;
    if (appointment == null) {
      appointment = new Appointment(id, storeId, wanted, services, user.userId());
    } else {
      appointment.apply(wanted, services);
    }
    appointments.saveAndFlush(appointment);
    record(user, existing == null ? "APPOINTMENT_CREATED" : "APPOINTMENT_CHANGED", appointment);
    return view(appointment);
  }

  /** Khách đã tới. Đơn lập ở quầy, theo giá lúc đó. */
  @Transactional
  public AppointmentView arrive(CurrentUser user, UUID storeId, UUID id) {
    requireDesk(user, storeId);
    var appointment = appointments.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (appointment.status() == AppointmentStatus.ARRIVED) {
      return view(appointment); // gửi lại
    }
    requireWaiting(appointment);
    if (!appointment.businessDate().equals(BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict("APPOINTMENT_NOT_TODAY", "Lịch này không phải của hôm nay");
    }
    appointment.arrive(user.userId());
    record(user, "APPOINTMENT_ARRIVED", appointment);
    return view(appointment);
  }

  /**
   * @param reason lý do hủy; trống là khách không tới
   */
  @Transactional
  public AppointmentView end(
      CurrentUser user, UUID storeId, UUID id, @Nullable AppointmentCancelReason reason) {
    requireDesk(user, storeId);
    var appointment = appointments.lock(id, storeId).orElseThrow(BusinessException::notFound);
    var outcome = reason == null ? AppointmentStatus.NO_SHOW : AppointmentStatus.CANCELLED;
    if (appointment.status() == outcome && appointment.reason() == reason) {
      return view(appointment); // gửi lại
    }
    requireWaiting(appointment);
    if (reason != null) {
      appointment.cancel(reason, user.userId());
    } else {
      if (appointment.startsAt().isAfter(Instant.now())) {
        throw BusinessException.conflict("APPOINTMENT_NOT_DUE", "Chưa tới giờ hẹn của khách");
      }
      appointment.noShow(user.userId());
    }
    record(user, reason == null ? "APPOINTMENT_NO_SHOW" : "APPOINTMENT_CANCELLED", appointment);
    return view(appointment);
  }

  private void requireDesk(CurrentUser user, UUID storeId) {
    user.require(DESK);
    user.requireRight(Right.APPOINTMENT);
    stores.requireAccess(user, storeId);
  }

  private List<Booked> servicesOf(UUID storeId, List<UUID> itemIds) {
    var quotes =
        menu.quote(
            storeId,
            SalesChannel.DIRECT,
            itemIds.stream().map(i -> new MenuQuotes.Choice(i, List.of())).toList());
    for (var quote : quotes) {
      if (!quote.service()) {
        throw BusinessException.conflict("NOT_A_SERVICE", quote.name() + " không phải dịch vụ");
      }
    }
    return quotes.stream().map(q -> new Booked(q.itemId(), q.name())).toList();
  }

  /** Khóa người làm rồi mới kiểm, để hai khách không cùng giữ một người. */
  private void requireFree(UUID storeId, UUID id, UUID workerId, Appointment.Content wanted) {
    var worker =
        workers
            .lock(workerId, storeId)
            .filter(ServiceWorker::active)
            .orElseThrow(BusinessException::notFound);
    if (worker.offOn(BusinessDay.of(wanted.startsAt()))) {
      throw BusinessException.conflict("WORKER_DAY_OFF", worker.name() + " nghỉ hôm đó");
    }
    var end = wanted.startsAt().plus(Duration.ofMinutes(wanted.minutes()));
    if (appointments.overlaps(workerId, id, wanted.startsAt(), end)) {
      throw BusinessException.conflict(
          "WORKER_BUSY", worker.name() + " đã có khách trong khoảng giờ này");
    }
  }

  private static void requireBookable(Instant startsAt) {
    var now = Instant.now();
    if (startsAt.isBefore(now) || startsAt.isAfter(now.plus(FARTHEST))) {
      throw BusinessException.invalid(
          "INVALID_TIME", "Giờ hẹn phải sau bây giờ và trong vòng " + FARTHEST.toDays() + " ngày");
    }
  }

  private static void requireWaiting(Appointment appointment) {
    if (!appointment.waiting()) {
      throw BusinessException.conflict("APPOINTMENT_ENDED", "Lịch này đã xong, không đổi được");
    }
  }

  private AppointmentView view(Appointment appointment) {
    appointments.flush(); // để trả đúng phiên bản mới
    var workerId = appointment.workerId();
    var worker = workerId == null ? null : workers.findById(workerId).orElse(null);
    return AppointmentView.of(
        appointment,
        worker == null ? null : worker.name(),
        orders.ofAppointments(List.of(appointment.id())).get(appointment.id()));
  }

  /** Không đưa tên, số điện thoại, ghi chú của khách vào nhật ký. */
  private void record(CurrentUser user, String action, Appointment appointment) {
    var payload = new HashMap<String, Object>();
    payload.put("appointmentId", appointment.id());
    payload.put("storeId", appointment.storeId());
    payload.put("startsAt", appointment.startsAt());
    if (appointment.workerId() != null) {
      payload.put("workerId", appointment.workerId());
    }
    if (appointment.reason() != null) {
      payload.put("reason", appointment.reason());
    }
    audit.record(user.userId(), action, payload);
  }
}
