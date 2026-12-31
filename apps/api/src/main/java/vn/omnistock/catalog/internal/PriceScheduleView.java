package vn.omnistock.catalog.internal;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Một lịch đổi giá (docs/specs/CAT-8). Đúng một trong ba: {@code percent} và {@code amount} (đồng)
 * âm là giảm, {@code fixedPrice} là đồng giá. {@code categoryIds} rỗng là mọi món, {@code storeId}
 * trống là mọi cửa hàng, {@code from} trống là cả ngày. {@code online}: áp cả cho đơn web và các
 * kênh khác, không chỉ khách tại quán. {@code tableTime}: áp cho tiền phòng, bàn theo giờ thay vì
 * cho món (docs/specs/DIN-6); trống là áp cho món.
 */
record PriceScheduleView(
    UUID id,
    @NotBlank @Size(max = 60) String name,
    @Nullable @Min(-90) @Max(100) Integer percent,
    @Nullable @Min(-Menu.MAX_PRICE) @Max(Menu.MAX_PRICE) Long amount,
    @Nullable @Min(1) @Max(Menu.MAX_PRICE) Long fixedPrice,
    @NotNull @Size(max = 100) List<@NotNull UUID> categoryIds,
    @Nullable UUID storeId,
    @Nullable LocalDate startsOn,
    @Nullable LocalDate endsOn,
    @Nullable @Pattern(regexp = Menu.CLOCK, message = Menu.NOT_A_CLOCK) String from,
    @Nullable @Pattern(regexp = Menu.CLOCK, message = Menu.NOT_A_CLOCK) String to,
    @NotNull @Size(min = 1, max = 7, message = "chọn ít nhất một ngày")
        List<@NotNull @Min(1) @Max(7) Integer> days,
    @NotNull Boolean online,
    @Nullable Boolean tableTime,
    @NotNull Boolean active,
    @Nullable Integer version)
    implements Editable.View<PriceScheduleView> {
  enum State {
    /** Đã tắt. */
    OFF,
    /** Chưa tới ngày bắt đầu. */
    UPCOMING,
    /** Trong khoảng ngày nhưng đang ngoài giờ. */
    WAITING,
    RUNNING,
    ENDED
  }

  @AssertTrue(message = "chọn đúng một cách đổi giá: phần trăm, số tiền hoặc đồng giá, khác 0")
  boolean isOneChange() {
    return Stream.of(percent, amount, fixedPrice).filter(Objects::nonNull).count() == 1
        && !Integer.valueOf(0).equals(percent)
        && !Long.valueOf(0).equals(amount);
  }

  @AssertTrue(message = "lịch tiền giờ không chọn nhóm món và không áp cho đơn web")
  boolean isTimeOnly() {
    return !Boolean.TRUE.equals(tableTime)
        || (!Boolean.TRUE.equals(online) && (categoryIds == null || categoryIds.isEmpty()));
  }

  @AssertTrue(message = "ngày kết thúc phải từ ngày bắt đầu trở đi")
  boolean isDatesInOrder() {
    return startsOn == null || endsOn == null || !endsOn.isBefore(startsOn);
  }

  @AssertTrue(message = "cần cả giờ bắt đầu và giờ kết thúc, hai giờ phải khác nhau")
  boolean isClockComplete() {
    return from == null ? to == null : to != null && !from.equals(to);
  }

  @Override
  public PriceScheduleView normalized(UUID id, @Nullable Integer version) {
    return new PriceScheduleView(
        id,
        name.strip(),
        percent,
        amount,
        fixedPrice,
        categoryIds.stream().distinct().sorted().toList(),
        storeId,
        startsOn,
        endsOn,
        from,
        to,
        days.stream().distinct().sorted().toList(),
        online,
        Boolean.TRUE.equals(tableTime),
        active,
        version);
  }

  State stateAt(LocalDateTime now) {
    if (!active) {
      return State.OFF;
    }
    if (day(now).filter(this::covers).isPresent()) {
      return State.RUNNING;
    }
    if (startsOn != null && now.toLocalDate().isBefore(startsOn)) {
      return State.UPCOMING;
    }
    return endsOn != null && now.toLocalDate().isAfter(endsOn) ? State.ENDED : State.WAITING;
  }

  /** Ngày mà khung giờ đang chạy bắt đầu; trống là đang ngoài giờ. */
  private Optional<LocalDate> day(LocalDateTime now) {
    if (from == null || to == null) {
      var today = now.toLocalDate();
      return days.contains(today.getDayOfWeek().getValue()) ? Optional.of(today) : Optional.empty();
    }
    return new Menu.Hours(from, to, days).startedOn(now);
  }

  private boolean covers(LocalDate day) {
    return (startsOn == null || !day.isBefore(startsOn))
        && (endsOn == null || !day.isAfter(endsOn));
  }
}
