package vn.omnistock.appointment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.appointment.internal.Appointment.AppointmentCancelReason;
import vn.omnistock.appointment.internal.Appointment.AppointmentStatus;
import vn.omnistock.ordering.Orders.AppointmentSale;

final class AppointmentViews {
  private AppointmentViews() {}

  /** Mức riêng của một dịch vụ. */
  record WorkerRate(@NotNull UUID itemId, @NotNull @Min(0) @Max(100) Integer percent) {}

  /**
   * Bỏ trống một phần khi lưu là giữ như cũ.
   *
   * @param commissionPercent mức chung; chỉ chủ, quản lý thấy
   * @param rates mức riêng theo dịch vụ; chỉ chủ, quản lý thấy
   * @param weeklyOff thứ nghỉ hằng tuần, 1 là thứ Hai, 7 là Chủ nhật
   * @param daysOff ngày nghỉ lẻ
   * @param version phiên bản người gửi đang sửa; tạo mới thì bỏ trống
   */
  record WorkerView(
      UUID id,
      @NotBlank @Size(max = 60) String name,
      @NotNull Boolean active,
      @Nullable @Min(0) @Max(100) Integer commissionPercent,
      @Nullable @Size(max = 100) List<@NotNull @Valid WorkerRate> rates,
      @Nullable @Size(max = 7) List<@NotNull @Min(1) @Max(7) Integer> weeklyOff,
      @Nullable @Size(max = 60) List<@NotNull LocalDate> daysOff,
      @Nullable Integer version) {
    @AssertTrue(message = "một dịch vụ chỉ có một mức riêng")
    boolean isRatesDistinct() {
      return rates == null
          || rates.contains(null)
          || rates.stream().map(WorkerRate::itemId).distinct().count() == rates.size();
    }

    /** {@code now}: người này đang thế nào, để điền chỗ bỏ trống. */
    WorkerView over(WorkerView now) {
      return new WorkerView(
          now.id,
          name.strip(),
          active,
          commissionPercent == null ? now.commissionPercent : commissionPercent,
          rates == null
              ? now.rates
              : rates.stream().sorted(Comparator.comparing(WorkerRate::itemId)).toList(),
          weeklyOff == null ? now.weeklyOff : weeklyOff.stream().distinct().sorted().toList(),
          daysOff == null ? now.daysOff : daysOff.stream().distinct().sorted().toList(),
          now.version);
    }

    WorkerView withoutCommission() {
      return new WorkerView(id, name, active, null, null, weeklyOff, daysOff, version);
    }

    int usualPercent() {
      return commissionPercent == null ? 0 : commissionPercent;
    }

    List<WorkerRate> ownRates() {
      return rates == null ? List.of() : rates;
    }

    List<Integer> weekly() {
      return weeklyOff == null ? List.of() : weeklyOff;
    }

    List<LocalDate> days() {
      return daysOff == null ? List.of() : daysOff;
    }
  }

  /**
   * @param workerId trống là chọn người sau
   * @param serviceIds các dịch vụ sẽ làm, theo thứ tự
   * @param version phiên bản người gửi đang sửa; tạo mới thì bỏ trống
   */
  record AppointmentRequest(
      @NotBlank @Size(max = 100) String guestName,
      @Nullable @Size(max = 30) String phone,
      @NotNull Instant startsAt,
      @NotNull @Min(5) @Max(720) Integer minutes,
      @Nullable UUID workerId,
      @NotNull @Size(max = 10) List<@NotNull UUID> serviceIds,
      @Nullable @Size(max = 200) String note,
      @Nullable Integer version) {}

  /** {@code reason} trống nghĩa là khách không tới. */
  record EndAppointmentRequest(@Nullable AppointmentCancelReason reason) {}

  record AppointmentServiceView(UUID itemId, String name) {}

  /** Đơn đã lập cho lịch này. */
  record AppointmentOrderView(UUID id, String label) {}

  /**
   * @param phone chỉ còn 3 số cuối khi lịch đã xong
   * @param order trống là chưa tính tiền
   */
  record AppointmentView(
      UUID id,
      String guestName,
      @Nullable String phone,
      Instant startsAt,
      int minutes,
      @Nullable UUID workerId,
      @Nullable String workerName,
      List<AppointmentServiceView> services,
      @Nullable String note,
      AppointmentStatus status,
      @Nullable AppointmentCancelReason reason,
      @Nullable AppointmentOrderView order,
      @Nullable Integer version) {
    static AppointmentView of(
        Appointment a, @Nullable String workerName, @Nullable AppointmentSale sale) {
      var content = a.content();
      return new AppointmentView(
          a.id(),
          content.guestName(),
          content.phone(),
          content.startsAt(),
          content.minutes(),
          content.workerId(),
          workerName,
          a.services().stream().map(s -> new AppointmentServiceView(s.itemId(), s.name())).toList(),
          content.note(),
          a.status(),
          a.reason(),
          sale == null ? null : new AppointmentOrderView(sale.orderId(), sale.label()),
          a.version());
    }
  }

  /** {@code amount}: số người bấm đang thấy; khác số máy chủ thì dừng. */
  record WorkerPaymentRequest(
      @NotNull UUID workerId,
      @NotNull LocalDate from,
      @NotNull LocalDate to,
      @NotNull @Min(0) Long amount) {}

  /**
   * @param latest lần gần nhất còn hiệu lực, hủy được
   */
  record WorkerPaymentView(
      UUID id,
      UUID workerId,
      LocalDate from,
      LocalDate to,
      long paid,
      long amount,
      String createdBy,
      Instant createdAt,
      @Nullable Instant voidedAt,
      boolean latest) {}

  /**
   * Kỳ sắp chốt.
   *
   * @param continues ngày bắt đầu nối tiếp kỳ trước, không chọn được
   * @param openOrder một đơn chưa đóng trong kỳ; có thì chưa chốt được
   */
  record WorkerPaymentDraft(
      LocalDate from,
      LocalDate to,
      boolean continues,
      long services,
      long paid,
      long amount,
      @Nullable String openOrder) {}
}
