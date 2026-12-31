package vn.omnistock.appointment.internal;

import java.time.LocalDate;
import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.appointment.internal.Appointment.AppointmentStatus;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.ServicePeople;

@Component
@RequiredArgsConstructor
class WorkerBook implements ServicePeople {
  private final ServiceWorkerRepository workers;
  private final AppointmentRepository appointments;
  private final WorkerPaymentRepository payments;

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, Person> find(UUID storeId, Collection<UUID> ids) {
    var wanted = new HashSet<>(ids);
    var found = workers.findStaff(storeId, wanted);
    if (found.size() < wanted.size()) {
      throw BusinessException.notFound();
    }
    for (var worker : found) {
      if (!worker.active()) {
        throw BusinessException.conflict("WORKER_OFF", worker.name() + " đã ngừng làm");
      }
    }
    return found.stream()
        .map(w -> new Person(w.id(), w.name(), w.commissionPercent(), w.rates()))
        .collect(Collectors.toMap(Person::id, Function.identity()));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void requireUnpaid(UUID storeId, Collection<UUID> ids, LocalDate date) {
    if (ids.isEmpty()) {
      return;
    }
    workers.lockAll(storeId, ids);
    if (payments.covers(ids, date)) {
      throw BusinessException.conflict(
          "COMMISSION_PAID", "Hoa hồng của ngày này đã chốt, hủy lần chốt trước rồi mới đổi");
    }
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void lockArrived(UUID storeId, UUID appointmentId) {
    var appointment =
        appointments.lock(appointmentId, storeId).orElseThrow(BusinessException::notFound);
    if (appointment.status() != AppointmentStatus.ARRIVED) {
      throw BusinessException.conflict("APPOINTMENT_NOT_ARRIVED", "Khách của lịch này chưa tới");
    }
  }
}
