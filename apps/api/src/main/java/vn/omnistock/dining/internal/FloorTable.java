package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.UUID;
import java.util.function.LongUnaryOperator;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.Orders;

/**
 * Một bàn trên sơ đồ. {@code sessionId} null là bàn trống, khi đó các số đều bằng 0.
 *
 * @param surcharge phụ thu nếu mở bàn này bây giờ, không phải số của lượt khách đang ngồi
 * @param hourlyRate giá một giờ nếu mở bàn này bây giờ; 0 là không tính giờ
 * @param guests số khách của cả nhóm bàn, ghi ở bàn chính; trống là chưa ghi
 * @param joinedTo tên bàn chính nếu bàn này đang gộp; {@code sessionId} khi đó là phiên của bàn
 *     chính, và các số bằng 0 vì đã tính ở bàn chính
 * @param buffet vé buffet của nhóm bàn, chỉ ở bàn chính (docs/specs/DIN-9)
 * @param booking khách đặt sẽ tới trong vài giờ nữa, hoặc đang trễ
 */
record FloorTable(
    UUID id,
    String area,
    String name,
    long surcharge,
    long hourlyRate,
    @Nullable UUID sessionId,
    @Nullable Instant openedAt,
    @Nullable Integer guests,
    @Nullable String joinedTo,
    int bills,
    boolean ordered,
    long total,
    long due,
    long waiting,
    long ready,
    long pendingCancels,
    boolean billPrinted,
    @Nullable ComingGuest booking,
    @Nullable Clock clock,
    Orders.@Nullable Buffet buffet) {
  /** Đồng hồ mới nhất của bàn. {@code amount} còn chạy thì là tạm tính. */
  record Clock(Instant startedAt, @Nullable Instant stoppedAt, long amount) {}

  record ComingGuest(UUID id, String guestName, int guests, Instant startsAt) {}

  FloorTable expecting(@Nullable ComingGuest guest) {
    return new FloorTable(
        id,
        area,
        name,
        surcharge,
        hourlyRate,
        sessionId,
        openedAt,
        guests,
        joinedTo,
        bills,
        ordered,
        total,
        due,
        waiting,
        ready,
        pendingCancels,
        billPrinted,
        guest,
        clock,
        buffet);
  }

  FloorTable timedBy(TableClock.ClockView view) {
    return new FloorTable(
        id,
        area,
        name,
        surcharge,
        hourlyRate,
        sessionId,
        openedAt,
        guests,
        joinedTo,
        bills,
        ordered,
        total,
        due,
        waiting,
        ready,
        pendingCancels,
        billPrinted,
        booking,
        new Clock(view.startedAt(), view.stoppedAt(), view.amount()),
        buffet);
  }

  static FloorTable joined(
      DiningTable table, TableSession session, @Nullable String to, LongUnaryOperator rates) {
    return new FloorTable(
        table.id(),
        table.area(),
        table.name(),
        table.surcharge(),
        rates.applyAsLong(table.hourlyRate()),
        session.rootId(),
        session.openedAt(),
        null,
        to,
        0,
        false,
        0,
        0,
        0,
        0,
        0,
        false,
        null,
        null,
        null);
  }
}
