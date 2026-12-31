package vn.omnistock.ordering.internal;

import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Ai làm dịch vụ gì, khách trả bao nhiêu, hoa hồng bao nhiêu (docs/specs/SVC-2). */
final class ServiceWork {
  private ServiceWork() {}

  /**
   * Cộng theo người. {@code workerId} trống là các dịch vụ chưa ghi người làm.
   *
   * @param services số lần làm, chưa trừ phần khách trả lại
   * @param paid khách thực trả, sau mọi khoản giảm, chưa trừ {@code refunded}
   * @param commission đã trừ phần của dịch vụ bị trả lại
   */
  record WorkerRow(
      @Nullable UUID workerId,
      @Nullable String name,
      long services,
      long paid,
      long refunded,
      long commission) {}

  /** Một dịch vụ đã làm, hoặc một lần trả lại: khi đó {@code paid}, {@code commission} âm. */
  record WorkRow(
      UUID orderId,
      String orderLabel,
      LocalDate date,
      UUID lineId,
      String name,
      int quantity,
      boolean refund,
      long paid,
      @Nullable Integer percent,
      long commission) {}
}
