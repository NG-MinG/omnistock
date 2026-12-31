package vn.omnistock.catalog.internal;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.LongUnaryOperator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.TimePricing;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class ScheduledTimePricing implements TimePricing {
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  private final PriceScheduleRepository schedules;

  @Override
  public List<Rate> rates(UUID storeId, long usual, Instant from, Instant until) {
    return rates(newestFirst(), storeId, usual, from, until);
  }

  @Override
  public LongUnaryOperator now(UUID storeId) {
    return new RunningSchedules(newestFirst(), storeId, LocalDateTime.now(VIETNAM))::hourly;
  }

  private List<PriceScheduleView> newestFirst() {
    return schedules.findAllByActiveTrueAndTableTimeTrueOrderByCreatedAtDescIdDesc().stream()
        .map(PriceSchedule::view)
        .toList();
  }

  static List<Rate> rates(
      List<PriceScheduleView> newestFirst, UUID storeId, long usual, Instant from, Instant until) {
    if (newestFirst.isEmpty()) {
      return List.of();
    }
    var end = LocalDateTime.ofInstant(until, VIETNAM);
    var rates = new ArrayList<Rate>();
    for (var at : turns(newestFirst, LocalDateTime.ofInstant(from, VIETNAM), end)) {
      long rate =
          at.isBefore(end) ? new RunningSchedules(newestFirst, storeId, at).hourly(usual) : usual;
      if (rates.isEmpty() || rates.getLast().hourlyRate() != rate) {
        rates.add(new Rate(at.atZone(VIETNAM).toInstant(), rate));
      }
    }
    return rates.size() == 1 && rates.getFirst().hourlyRate() == usual ? List.of() : rates;
  }

  /** Mọi lúc giá có thể đổi: đầu ngày, và giờ bắt đầu, kết thúc của từng lịch. */
  private static TreeSet<LocalDateTime> turns(
      List<PriceScheduleView> all, LocalDateTime from, LocalDateTime until) {
    var times = new TreeSet<LocalTime>(List.of(LocalTime.MIDNIGHT));
    for (var schedule : all) {
      if (schedule.from() != null && schedule.to() != null) {
        times.add(LocalTime.parse(schedule.from()));
        times.add(LocalTime.parse(schedule.to()));
      }
    }
    var turns = new TreeSet<LocalDateTime>(List.of(from, until));
    for (var day = from.toLocalDate(); !day.isAfter(until.toLocalDate()); day = day.plusDays(1)) {
      for (var time : times) {
        var turn = day.atTime(time);
        if (turn.isAfter(from) && turn.isBefore(until)) {
          turns.add(turn);
        }
      }
    }
    return turns;
  }
}
