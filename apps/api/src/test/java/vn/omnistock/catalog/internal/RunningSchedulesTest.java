package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import vn.omnistock.catalog.internal.PriceScheduleView.State;

/** AC2, AC3, AC4 của docs/specs/CAT-8. 21/12/2026 là thứ Hai. */
class RunningSchedulesTest {
  private static final List<Integer> ALL_WEEK = List.of(1, 2, 3, 4, 5, 6, 7);
  private static final UUID STORE = UUID.randomUUID();
  private static final UUID TEA = UUID.randomUUID();
  private static final LocalDateTime MONDAY_NOON = at(21, 12, 0);

  @Test
  void roundingNeverTurnsADiscountIntoARiseOrBack() {
    assertThat(RunningSchedules.changed(45_000, -20)).isEqualTo(36_000);
    assertThat(RunningSchedules.changed(47_000, -15)).isEqualTo(40_000); // 39.950
    assertThat(RunningSchedules.changed(35_000, -10)).as("31.500 lên 32.000").isEqualTo(32_000);
    assertThat(RunningSchedules.changed(2_000, -20)).isEqualTo(1_600);
    assertThat(RunningSchedules.changed(500, 10)).isEqualTo(600);
    assertThat(RunningSchedules.changed(12_300, 1)).as("12.423 về 12.000").isEqualTo(12_300);
    assertThat(RunningSchedules.changed(12_600, -1)).as("12.474 về 12.000").isEqualTo(12_000);
    assertThat(RunningSchedules.changed(12_700, -1)).as("12.573 lên 13.000").isEqualTo(12_700);
    assertThat(RunningSchedules.changed(0, 50)).isZero();
    assertThat(RunningSchedules.changed(Menu.MAX_PRICE, 100)).isEqualTo(Menu.MAX_PRICE);
  }

  /** AC13. */
  @Test
  void anAmountIsExactAndNeverGivesACheapItemAway() {
    var less = schedule("Bớt", 0).amount(-10_000).build();
    assertThat(RunningSchedules.itemPrice(45_500, less)).as("không làm tròn").isEqualTo(35_500);
    assertThat(RunningSchedules.itemPrice(12_000, less)).isEqualTo(2_000);
    assertThat(RunningSchedules.itemPrice(11_000, less)).as("bớt quá 90%").isEqualTo(11_000);
    assertThat(RunningSchedules.itemPrice(10_000, less)).isEqualTo(10_000);
    assertThat(RunningSchedules.itemPrice(8_000, less)).isEqualTo(8_000);
    assertThat(RunningSchedules.itemPrice(0, less)).isZero();
    var more = schedule("Thêm", 0).amount(5_000).build();
    assertThat(RunningSchedules.itemPrice(45_000, more)).isEqualTo(50_000);
    assertThat(RunningSchedules.itemPrice(0, more)).isZero();
    assertThat(RunningSchedules.itemPrice(Menu.MAX_PRICE, more)).isEqualTo(Menu.MAX_PRICE);
  }

  /** AC14. */
  @Test
  void oneFixedPriceNeverRaisesAnItemButSetsTheHourlyRate() {
    var flat = schedule("Đồng giá", 0).fixed(29_000).build();
    assertThat(RunningSchedules.itemPrice(45_000, flat)).isEqualTo(29_000);
    assertThat(RunningSchedules.itemPrice(15_000, flat)).isEqualTo(15_000);
    assertThat(RunningSchedules.itemPrice(0, flat)).isZero();
    assertThat(price(List.of(flat))).isEqualTo("Đồng giá 29000");

    var evening = schedule("Tối", 0).fixed(99_000).clock("18:00", "22:00").build();
    assertThat(rates(at(21, 12, 0), 1, evening))
        .containsExactly("21 12:00 60000", "21 18:00 99000", "21 22:00 60000");
    var hourly = new RunningSchedules(List.of(flat), STORE, MONDAY_NOON);
    assertThat(hourly.hourly(60_000)).isEqualTo(29_000);
    assertThat(hourly.hourly(0)).as("bàn không tính giờ").isZero();
  }

  @Test
  void theFirstMinuteCountsAndTheLastDoesNot() {
    var happyHour = schedule("Giờ vàng", -20).clock("14:00", "17:00").build();
    assertThat(happyHour.stateAt(at(21, 13, 59))).isEqualTo(State.WAITING);
    assertThat(happyHour.stateAt(at(21, 14, 0))).isEqualTo(State.RUNNING);
    assertThat(happyHour.stateAt(at(21, 16, 59))).isEqualTo(State.RUNNING);
    assertThat(happyHour.stateAt(at(21, 17, 0))).isEqualTo(State.WAITING);
  }

  @Test
  void datesIncludeBothEndsAndAnOvernightWindowBelongsToTheDayItStarts() {
    var party = schedule("Đêm", 10).dates(21, 22).clock("22:00", "02:00").build();
    assertThat(party.stateAt(at(20, 23, 0))).isEqualTo(State.UPCOMING);
    assertThat(party.stateAt(at(21, 1, 0))).as("khung giờ của ngày 20").isEqualTo(State.WAITING);
    assertThat(party.stateAt(at(22, 23, 0))).isEqualTo(State.RUNNING);
    assertThat(party.stateAt(at(23, 1, 59))).as("khung giờ của ngày 22").isEqualTo(State.RUNNING);
    assertThat(party.stateAt(at(23, 2, 0))).isEqualTo(State.ENDED);

    var allDay = schedule("Lễ", 10).dates(21, 22).build();
    assertThat(allDay.stateAt(at(21, 0, 0))).isEqualTo(State.RUNNING);
    assertThat(allDay.stateAt(at(22, 23, 59))).isEqualTo(State.RUNNING);
    assertThat(allDay.stateAt(at(23, 0, 0))).isEqualTo(State.ENDED);
  }

  @Test
  void onlyTheChosenDaysAndOnlyWhenOn() {
    var weekend = schedule("Cuối tuần", 10).days(6, 7).build();
    assertThat(weekend.stateAt(at(25, 23, 59))).isEqualTo(State.WAITING);
    assertThat(weekend.stateAt(at(26, 0, 0))).isEqualTo(State.RUNNING);
    assertThat(weekend.stateAt(at(28, 0, 0))).isEqualTo(State.WAITING);
    assertThat(schedule("Tắt", 10).off().build().stateAt(MONDAY_NOON)).isEqualTo(State.OFF);
  }

  /** Danh sách đưa vào theo thứ tự mới nhất trước. */
  @Test
  void theMostSpecificScheduleWinsAndTheyNeverAddUp() {
    var newest = schedule("Mới", -10).build();
    var older = schedule("Cũ", -20).build();
    var tea = schedule("Trà", -30).only(TEA).build();
    var here = schedule("Cửa hàng", -40).at(STORE).build();
    var dated = schedule("Có ngày", -50).dates(21, 21).build();
    assertThat(price(List.of(newest, older))).isEqualTo("Mới 90000");
    assertThat(price(List.of(newest, older, tea))).isEqualTo("Trà 70000");
    assertThat(price(List.of(newest, older, tea, here))).isEqualTo("Cửa hàng 60000");
    assertThat(price(List.of(newest, older, tea, here, dated))).isEqualTo("Có ngày 50000");
  }

  @Test
  void otherStoresOtherGroupsAndOnlineOrdersKeepTheirPrice() {
    assertThat(price(List.of(schedule("Nơi khác", -10).at(UUID.randomUUID()).build())))
        .isEqualTo("null 100000");
    assertThat(price(List.of(schedule("Nhóm khác", -10).only(UUID.randomUUID()).build())))
        .isEqualTo("null 100000");
    var inStoreOnly = schedule("Tại quán", -50).dates(21, 21).build();
    var everywhere = schedule("Mọi kênh", -10).online().build();
    var running = new RunningSchedules(List.of(inStoreOnly, everywhere), STORE, MONDAY_NOON);
    assertThat(running.price(100_000, TEA, false).price()).isEqualTo(50_000);
    assertThat(running.price(100_000, TEA, true).price()).isEqualTo(90_000);
  }

  private static String price(List<PriceScheduleView> newestFirst) {
    var priced = new RunningSchedules(newestFirst, STORE, MONDAY_NOON).price(100_000, TEA, false);
    return priced.schedule() + " " + priced.price();
  }

  private static LocalDateTime at(int day, int hour, int minute) {
    return LocalDateTime.of(2026, 12, day, hour, minute);
  }

  private static Draft schedule(String name, int percent) {
    return new Draft(name, percent);
  }

  /** AC1, AC3, AC5 của docs/specs/DIN-6. */
  @Test
  void hourlyRatesChangeAtTheMinuteTheScheduleTurns() {
    var evening = schedule("Tối", 50).clock("18:00", "02:00").days(1, 2).build();
    assertThat(rates(at(21, 17, 0), 2, evening))
        .as("thứ Hai, thứ Ba; khung giờ qua đêm thuộc ngày bắt đầu")
        .containsExactly(
            "21 17:00 60000",
            "21 18:00 90000",
            "22 02:00 60000",
            "22 18:00 90000",
            "23 02:00 60000");
    assertThat(rates(at(21, 19, 30), 1, evening))
        .containsExactly("21 19:30 90000", "22 02:00 60000", "22 18:00 90000", "22 19:30 60000");
  }

  @Test
  void hourlyRatesFollowDatesPriorityAndStore() {
    var everyDay = schedule("Cả ngày", -50).build();
    var holiday = schedule("Lễ", 100).dates(22, 22).build();
    assertThat(rates(at(21, 12, 0), 2, everyDay, holiday))
        .containsExactly("21 12:00 30000", "22 00:00 120000", "23 00:00 30000", "23 12:00 60000");
    assertThat(rates(at(21, 12, 0), 2, schedule("Nơi khác", 10).at(UUID.randomUUID()).build()))
        .isEmpty();
    assertThat(rates(at(21, 12, 0), 2, schedule("Đã tắt", 10).off().build())).isEmpty();
    assertThat(rates(at(21, 12, 0), 2)).isEmpty();
  }

  private static List<String> rates(LocalDateTime from, int days, PriceScheduleView... all) {
    return ScheduledTimePricing.rates(
            List.of(all), STORE, 60_000, instant(from), instant(from.plusDays(days)))
        .stream()
        .map(r ->
            DateTimeFormatter.ofPattern("dd HH:mm").withZone(ZoneOffset.ofHours(7)).format(r.at())
                + " "
                + r.hourlyRate())
        .toList();
  }

  private static Instant instant(LocalDateTime time) {
    return time.toInstant(ZoneOffset.ofHours(7));
  }

  private static final class Draft {
    private final String name;
    private @Nullable Integer percent;
    private @Nullable Long amount;
    private @Nullable Long fixedPrice;
    private List<UUID> categories = List.of();
    private @Nullable UUID store;
    private @Nullable LocalDate startsOn;
    private @Nullable LocalDate endsOn;
    private @Nullable String from;
    private @Nullable String to;
    private List<Integer> days = ALL_WEEK;
    private boolean online;
    private boolean active = true;

    Draft(String name, int percent) {
      this.name = name;
      this.percent = percent;
    }

    Draft amount(long change) {
      percent = null;
      amount = change;
      return this;
    }

    Draft fixed(long price) {
      percent = null;
      fixedPrice = price;
      return this;
    }

    Draft only(UUID category) {
      categories = List.of(category);
      return this;
    }

    Draft at(UUID storeId) {
      store = storeId;
      return this;
    }

    Draft dates(int first, int last) {
      startsOn = LocalDate.of(2026, 12, first);
      endsOn = LocalDate.of(2026, 12, last);
      return this;
    }

    Draft clock(String start, String end) {
      from = start;
      to = end;
      return this;
    }

    Draft days(Integer... chosen) {
      days = List.of(chosen);
      return this;
    }

    Draft online() {
      online = true;
      return this;
    }

    Draft off() {
      active = false;
      return this;
    }

    PriceScheduleView build() {
      return new PriceScheduleView(
          UUID.randomUUID(),
          name,
          percent,
          amount,
          fixedPrice,
          categories,
          store,
          startsOn,
          endsOn,
          from,
          to,
          days,
          online,
          false,
          active,
          0);
    }
  }
}
