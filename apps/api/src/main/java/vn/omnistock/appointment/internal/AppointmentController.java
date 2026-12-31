package vn.omnistock.appointment.internal;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.appointment.internal.AppointmentViews.AppointmentRequest;
import vn.omnistock.appointment.internal.AppointmentViews.AppointmentView;
import vn.omnistock.appointment.internal.AppointmentViews.EndAppointmentRequest;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentDraft;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentRequest;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentView;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class AppointmentController {
  private final AppointmentBook book;
  private final WorkerService workers;
  private final WorkerPaymentService payments;

  @GetMapping("/workers")
  List<WorkerView> listWorkers(CurrentUser user, @PathVariable UUID storeId) {
    return workers.list(user, storeId);
  }

  @PutMapping("/workers/{id}")
  WorkerView putWorker(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody WorkerView body) {
    return workers.save(user, storeId, id, body);
  }

  @GetMapping("/worker-payments")
  List<WorkerPaymentView> listWorkerPayments(
      CurrentUser user, @PathVariable UUID storeId, @RequestParam UUID workerId) {
    return payments.list(user, storeId, workerId);
  }

  @GetMapping("/worker-payments/draft")
  WorkerPaymentDraft getWorkerPaymentDraft(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam UUID workerId,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to) {
    return payments.draft(user, storeId, workerId, from, to);
  }

  @PutMapping("/worker-payments/{id}")
  WorkerPaymentView putWorkerPayment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody WorkerPaymentRequest body) {
    return payments.pay(user, storeId, id, body);
  }

  @PutMapping("/worker-payments/{id}/voided")
  WorkerPaymentView putWorkerPaymentVoided(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return payments.cancel(user, storeId, id);
  }

  @GetMapping("/appointments")
  List<AppointmentView> listAppointments(
      CurrentUser user, @PathVariable UUID storeId, @RequestParam LocalDate date) {
    return book.day(user, storeId, date);
  }

  @PutMapping("/appointments/{id}")
  AppointmentView putAppointment(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody AppointmentRequest body) {
    return book.save(user, storeId, id, body);
  }

  @PutMapping("/appointments/{id}/arrived")
  AppointmentView putAppointmentArrived(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return book.arrive(user, storeId, id);
  }

  @PutMapping("/appointments/{id}/ended")
  AppointmentView putAppointmentEnded(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody EndAppointmentRequest body) {
    return book.end(user, storeId, id, body.reason());
  }
}
