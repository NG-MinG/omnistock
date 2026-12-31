package vn.omnistock.appointment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerPaymentRequest;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.ServiceCommissions.Earned;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần chốt và trả hoa hồng cho một người. Không sửa, không xóa; nhầm thì hủy. */
@Entity
@DynamicUpdate // database chỉ cho điền phần hủy
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class WorkerPayment extends TenantEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID workerId;
  private LocalDate fromDate;
  private LocalDate toDate;
  private long paid;
  private long amount;
  private UUID createdBy;
  private Instant createdAt;
  private @Nullable UUID voidedBy;
  private @Nullable Instant voidedAt;

  WorkerPayment(UUID id, UUID storeId, UUID workerId, Period period, Earned earned, UUID by) {
    this.id = id;
    this.storeId = storeId;
    this.workerId = workerId;
    fromDate = period.from();
    toDate = period.to();
    paid = earned.paid();
    amount = earned.commission();
    createdBy = by;
    createdAt = Instant.now();
  }

  boolean says(WorkerPaymentRequest request) {
    return workerId.equals(request.workerId())
        && fromDate.equals(request.from())
        && toDate.equals(request.to())
        && amount == request.amount();
  }

  void cancel(UUID by) {
    voidedBy = by;
    voidedAt = Instant.now();
  }
}
