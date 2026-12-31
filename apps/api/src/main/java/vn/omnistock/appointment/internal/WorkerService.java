package vn.omnistock.appointment.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerRate;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerView;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Người làm dịch vụ của từng cửa hàng (docs/specs/SVC-1, quy tắc 1 và 7). */
@Service
@RequiredArgsConstructor
class WorkerService {
  private final ServiceWorkerRepository workers;
  private final AppointmentRepository appointments;
  private final MenuQuotes menu;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<WorkerView> list(CurrentUser user, UUID storeId) {
    user.require(AppointmentBook.DESK);
    stores.requireAccess(user, storeId);
    boolean manages = user.role() == Role.OWNER || user.role() == Role.MANAGER;
    return workers.findStaff(storeId).stream()
        .map(ServiceWorker::view)
        .map(w -> manages ? w : w.withoutCommission())
        .toList();
  }

  @Transactional
  public WorkerView save(CurrentUser user, UUID storeId, UUID id, WorkerView request) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WORKER_PAY);
    stores.requireAccess(user, storeId);
    var existing = workers.lock(id, storeId);
    var worker = existing.orElseGet(() -> new ServiceWorker(id, storeId));
    var before = existing.map(ServiceWorker::view).orElse(null);
    var wanted = request.over(worker.view());
    if (before != null) {
      if (before.equals(wanted)) {
        return before; // gửi lại
      }
      if (!Objects.equals(before.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa mục này, hãy tải lại");
      }
    }
    if (wanted.active()
        && workers.existsByStoreIdAndActiveTrueAndNameIgnoreCaseAndIdNot(
            storeId, wanted.name(), id)) {
      throw BusinessException.conflict("WORKER_NAME_TAKEN", "Đã có người làm tên " + wanted.name());
    }
    if (!wanted.active() && appointments.anyWaitingFor(id, BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict(
          "WORKER_BUSY", "Người này còn lịch hẹn, hãy chuyển khách sang người khác trước");
    }
    requireServices(storeId, worker, wanted);
    worker.apply(wanted);
    requireNobodyWaiting(worker);
    var after = workers.saveAndFlush(worker).view();
    audit.record(
        user.userId(),
        before == null ? "WORKER_CREATED" : "WORKER_CHANGED",
        before == null
            ? Map.of("storeId", storeId, "to", after)
            : Map.of("storeId", storeId, "from", before, "to", after));
    return after;
  }

  /** Mức riêng đã có thì giữ, kể cả khi dịch vụ đó đã ngừng bán. */
  private void requireServices(UUID storeId, ServiceWorker worker, WorkerView wanted) {
    var added =
        wanted.ownRates().stream()
            .map(WorkerRate::itemId)
            .filter(i -> !worker.rates().containsKey(i))
            .map(i -> new MenuQuotes.Choice(i, List.of()))
            .toList();
    if (added.isEmpty()) {
      return;
    }
    for (var quote : menu.quote(storeId, SalesChannel.DIRECT, added)) {
      if (!quote.service()) {
        throw BusinessException.conflict("NOT_A_SERVICE", quote.name() + " không phải dịch vụ");
      }
    }
  }

  private void requireNobodyWaiting(ServiceWorker worker) {
    appointments.findWaitingDays(worker.id(), BusinessDay.of(Instant.now())).stream()
        .filter(worker::offOn)
        .findFirst()
        .ifPresent(day -> {
          throw BusinessException.conflict(
              "WORKER_BUSY",
              "%s có khách hẹn ngày %d/%d, hãy chuyển khách trước"
                  .formatted(worker.name(), day.getDayOfMonth(), day.getMonthValue()));
        });
  }
}
