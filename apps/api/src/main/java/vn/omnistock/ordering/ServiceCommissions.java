package vn.omnistock.ordering;

import java.util.Optional;
import java.util.UUID;

/** Hoa hồng đã tính trên đơn, để nơi giữ danh sách người làm chốt trả (docs/specs/SVC-4). */
public interface ServiceCommissions {
  /**
   * @param paid khách thực trả cho dịch vụ, đã trừ hoàn tiền trong kỳ
   * @param commission âm khi hoàn nhiều hơn làm
   */
  record Earned(long services, long paid, long commission) {}

  Earned of(UUID storeId, UUID workerId, Period period);

  /** Tên một đơn chưa đóng của ngày {@code period.to()} trở về trước: hoa hồng còn đổi được. */
  Optional<String> anyOpen(UUID storeId, Period period);
}
