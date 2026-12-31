package vn.omnistock.catalog.internal;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Các lịch đổi giá đang chạy ở một cửa hàng (docs/specs/CAT-8, quy tắc 3 và 6). */
final class RunningSchedules {
  /** {@code schedule} là tên lịch, trống khi vẫn là giá thường. */
  record Priced(long price, @Nullable String schedule) {}

  /** Lịch càng cụ thể càng đứng trước. */
  private static final Comparator<PriceScheduleView> MOST_SPECIFIC_FIRST =
      Comparator.<PriceScheduleView, Boolean>comparing(
              s -> s.startsOn() == null && s.endsOn() == null)
          .thenComparing(s -> s.storeId() == null)
          .thenComparing(s -> s.categoryIds().isEmpty());

  private static final long STEP = 1_000;
  private static final long SMALL_STEP = 100;
  private static final long SMALL = 10_000;

  private final List<PriceScheduleView> running;

  /** {@code newestFirst}: hai lịch ngang nhau thì lấy lịch tạo sau. */
  RunningSchedules(List<PriceScheduleView> newestFirst, UUID storeId, LocalDateTime now) {
    running =
        newestFirst.stream()
            .filter(s -> s.storeId() == null || s.storeId().equals(storeId))
            .filter(s -> s.stateAt(now) == PriceScheduleView.State.RUNNING)
            .sorted(MOST_SPECIFIC_FIRST) // sắp ổn định nên giữ thứ tự mới trước
            .toList();
  }

  /** {@code online}: khách không mua tại cửa hàng. */
  Priced price(long usual, UUID categoryId, boolean online) {
    return running.stream()
        .filter(s -> !online || s.online())
        .filter(s -> s.categoryIds().isEmpty() || s.categoryIds().contains(categoryId))
        .findFirst()
        .map(s -> new Priced(itemPrice(usual, s), s.name()))
        .filter(p -> p.price() != usual)
        .orElseGet(() -> new Priced(usual, null));
  }

  /** Giá một giờ khi danh sách chỉ gồm lịch tiền giờ. */
  long hourly(long usual) {
    if (usual == 0 || running.isEmpty()) {
      return usual;
    }
    var schedule = running.getFirst();
    var fixed = schedule.fixedPrice();
    return fixed == null ? moved(usual, schedule) : fixed;
  }

  /** Đồng giá không làm mặt hàng đang rẻ hơn đắt lên. */
  static long itemPrice(long usual, PriceScheduleView schedule) {
    var fixed = schedule.fixedPrice();
    return fixed == null ? moved(usual, schedule) : Math.min(usual, fixed);
  }

  private static long moved(long usual, PriceScheduleView schedule) {
    var percent = schedule.percent();
    if (percent != null) {
      return changed(usual, percent);
    }
    long amount = Objects.requireNonNull(schedule.amount());
    long price = usual + amount;
    // Bớt quá 90% thì giữ giá thường, để mặt hàng rẻ không thành cho không.
    return usual == 0 || price * 10 < usual ? usual : Math.min(Menu.MAX_PRICE, price);
  }

  static long changed(long usual, int percent) {
    long step = usual < SMALL ? SMALL_STEP : STEP;
    long rounded = (usual * (100 + percent) + 50 * step) / (100 * step) * step;
    return percent < 0
        ? Math.min(usual, rounded)
        : Math.min(Menu.MAX_PRICE, Math.max(usual, rounded));
  }
}
