package vn.omnistock.appointment.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentDraft;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentRequest;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentView;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.ServiceCommissions;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Chốt và ghi đã trả hoa hồng (docs/specs/SVC-4). Khóa người làm rồi mới kiểm. */
@Service
@RequiredArgsConstructor
class WorkerPaymentService {
  private static final Limit SHOWN = Limit.of(50);

  private final WorkerPaymentRepository payments;
  private final ServiceWorkerRepository workers;
  private final ServiceCommissions commissions;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<WorkerPaymentView> list(CurrentUser user, UUID storeId, UUID workerId) {
    requireManager(user, storeId);
    requireWorker(storeId, workerId);
    var found =
        payments.findAllByWorkerIdAndStoreIdOrderByCreatedAtDescIdDesc(workerId, storeId, SHOWN);
    var latest = latest(workerId);
    var names =
        staff.displayNames(found.stream().map(WorkerPayment::createdBy).distinct().toList());
    return found.stream().map(p -> view(p, latest, names.getOrDefault(p.createdBy(), ""))).toList();
  }

  /** {@code from} chỉ dùng cho lần đầu; sau đó kỳ mới luôn nối tiếp kỳ trước. */
  @Transactional(readOnly = true)
  public WorkerPaymentDraft draft(
      CurrentUser user, UUID storeId, UUID workerId, LocalDate from, LocalDate to) {
    requireManager(user, storeId);
    requireWorker(storeId, workerId);
    var latest = latest(workerId);
    var start = latest == null ? from : latest.toDate().plusDays(1);
    var period = new Period(start, to.isBefore(start) ? start : to);
    var earned = commissions.of(storeId, workerId, period);
    return new WorkerPaymentDraft(
        period.from(),
        period.to(),
        latest != null,
        earned.services(),
        earned.paid(),
        earned.commission(),
        commissions.anyOpen(storeId, period).orElse(null));
  }

  @Transactional
  public WorkerPaymentView pay(
      CurrentUser user, UUID storeId, UUID id, WorkerPaymentRequest request) {
    requireManager(user, storeId);
    var worker = workers.lock(request.workerId(), storeId).orElseThrow(BusinessException::notFound);
    var sent = payments.findById(id).orElse(null);
    if (sent != null) {
      if (!sent.storeId().equals(storeId) || !sent.says(request)) {
        throw BusinessException.conflict("PAYMENT_REUSED", "Lần trả này đã ghi nội dung khác");
      }
      return view(sent, latest(worker.id()), nameOf(sent)); // gửi lại
    }
    var period = new Period(request.from(), request.to());
    if (!period.to().isBefore(BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict("DAY_NOT_OVER", "Chỉ chốt được tới hết hôm qua");
    }
    var before = latest(worker.id());
    if (before != null && !before.toDate().plusDays(1).equals(period.from())) {
      throw BusinessException.conflict(
          "PERIOD_NOT_NEXT", worker.name() + " vừa được chốt kỳ khác, hãy tải lại");
    }
    commissions
        .anyOpen(storeId, period)
        .ifPresent(label -> {
          throw BusinessException.conflict(
              "ORDERS_OPEN", "Còn đơn chưa đóng trong kỳ: " + label + ". Đóng đơn rồi chốt");
        });
    var earned = commissions.of(storeId, worker.id(), period);
    if (earned.commission() != request.amount()) {
      throw BusinessException.conflict(
          "AMOUNT_CHANGED", "Số hoa hồng vừa thay đổi, xem lại rồi chốt");
    }
    var payment = new WorkerPayment(id, storeId, worker.id(), period, earned, user.userId());
    payments.saveAndFlush(payment);
    audit.record(user.userId(), "WORKER_PAID", details(payment));
    return view(payment, payment, nameOf(payment));
  }

  @Transactional
  public WorkerPaymentView cancel(CurrentUser user, UUID storeId, UUID id) {
    requireManager(user, storeId);
    var workerId = payments.findWorkerId(id, storeId).orElseThrow(BusinessException::notFound);
    if (workers.lock(workerId, storeId).isEmpty()) {
      throw BusinessException.notFound();
    }
    var payment = payments.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound);
    if (payment.voidedAt() == null) {
      var latest = latest(payment.workerId());
      if (latest == null || !latest.id().equals(id)) {
        throw BusinessException.conflict("NOT_LATEST", "Chỉ hủy được lần chốt gần nhất");
      }
      payment.cancel(user.userId());
      payments.saveAndFlush(payment);
      audit.record(user.userId(), "WORKER_PAYMENT_VOIDED", details(payment));
    }
    return view(payment, latest(payment.workerId()), nameOf(payment));
  }

  private void requireManager(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WORKER_PAY);
    stores.requireAccess(user, storeId);
  }

  private void requireWorker(UUID storeId, UUID workerId) {
    if (!workers.existsByIdAndStoreId(workerId, storeId)) {
      throw BusinessException.notFound();
    }
  }

  private @Nullable WorkerPayment latest(UUID workerId) {
    return payments.findFirstByWorkerIdAndVoidedAtIsNullOrderByToDateDesc(workerId).orElse(null);
  }

  private String nameOf(WorkerPayment p) {
    return staff.displayNames(List.of(p.createdBy())).getOrDefault(p.createdBy(), "");
  }

  private static WorkerPaymentView view(
      WorkerPayment p, @Nullable WorkerPayment latest, String createdBy) {
    return new WorkerPaymentView(
        p.id(),
        p.workerId(),
        p.fromDate(),
        p.toDate(),
        p.paid(),
        p.amount(),
        createdBy,
        p.createdAt(),
        p.voidedAt(),
        latest != null && latest.id().equals(p.id()));
  }

  private static Map<String, Object> details(WorkerPayment p) {
    return Map.of(
        "paymentId", p.id(),
        "storeId", p.storeId(),
        "workerId", p.workerId(),
        "from", p.fromDate(),
        "to", p.toDate(),
        "amount", p.amount());
  }
}
