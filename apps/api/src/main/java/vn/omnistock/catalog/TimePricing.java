package vn.omnistock.catalog;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.LongUnaryOperator;

/** Giá phòng, bàn theo lịch (docs/specs/DIN-6). Chạy trong transaction của nơi gọi. */
public interface TimePricing {
  record Rate(Instant at, long hourlyRate) {}

  /**
   * Giá một giờ kể từ từng mốc, theo thứ tự thời gian; mốc đầu là {@code from}. Rỗng khi giá không
   * đổi so với {@code usual}. Sau {@code until} là giá thường.
   */
  List<Rate> rates(UUID storeId, long usual, Instant from, Instant until);

  /** Đổi giá giờ thường thành giá đang áp. */
  LongUnaryOperator now(UUID storeId);
}
