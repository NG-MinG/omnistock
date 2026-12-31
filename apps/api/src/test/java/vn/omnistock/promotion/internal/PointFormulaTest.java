package vn.omnistock.promotion.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import vn.omnistock.ordering.PaidItem;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.LoyaltyRules.Rate;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.promotion.internal.PointFormula.Basis;

/** Công thức tích điểm trong docs/specs/CRM-6. */
class PointFormulaTest {
  private static final UUID STORE = UUID.randomUUID();
  private static final UUID PHO = UUID.randomUUID();
  private static final UUID BEER = UUID.randomUUID();
  private static final UUID TEA = UUID.randomUUID();
  private static final UUID DRINKS = UUID.randomUUID();
  private static final Map<UUID, UUID> PLACES =
      Map.of(PHO, UUID.randomUUID(), BEER, DRINKS, TEA, DRINKS);
  private static final LocalDate TUESDAY = LocalDate.of(2026, 12, 29);
  private static final List<Integer> WEEK = List.of(1, 2, 3, 4, 5, 6, 7);

  /** AC1: đúng số điểm như công thức cũ, làm tròn một lần trên cả bill. */
  @Test
  void wholePercentsGiveExactlyWhatTheyAlwaysGave() {
    var random = new Random(6);
    for (int i = 0; i < 20_000; i++) {
      int percent = random.nextInt(21);
      var items =
          IntStream.range(0, 1 + random.nextInt(6))
              .mapToObj(_ -> new PaidItem(UUID.randomUUID(), "Món", 1 + random.nextInt(9_999_999)))
              .toList();
      long net = items.stream().mapToLong(PaidItem::paid).sum();
      assertThat(points(rules(percent * 10, List.of(), List.of()), noon(), items))
          .isEqualTo(net * percent / 100);
    }
  }

  /** AC2. */
  @Test
  void halfPercentsRoundDownOnce() {
    assertThat(points(rules(15, List.of(), List.of()), noon(), paid(PHO, 33_333))).isEqualTo(499);
    var two = List.of(new PaidItem(PHO, "Phở", 50), new PaidItem(BEER, "Bia", 50));
    assertThat(points(rules(10, List.of(), List.of()), noon(), two)).as("0,5 + 0,5").isEqualTo(1);
  }

  /** AC4. */
  @Test
  void theItemBeatsItsCategoryWhichBeatsTheTier() {
    var rates = List.of(new Rate(null, DRINKS, 50), new Rate(BEER, null, 10));
    var items =
        List.of(
            new PaidItem(PHO, "Phở", 100_000),
            new PaidItem(BEER, "Bia", 100_000),
            new PaidItem(TEA, "Trà", 100_000));
    var lines =
        PointFormula.lines(rules(30, rates, List.of()), tier(30), PLACES, STORE, noon(), items);
    assertThat(lines)
        .extracting(l -> l.name() + " " + l.basis() + " " + l.points())
        .containsExactly("Phở TIER 3000", "Bia ITEM 1000", "Trà CATEGORY 5000");
  }

  /** AC3, AC5. */
  @Test
  void onlyTheBiggestBoostCountsAndZeroStaysZero() {
    var boosts = List.of(boost("Đôi", 20, null, null, WEEK), boost("Ba", 30, null, null, WEEK));
    var rules = rules(30, List.of(new Rate(BEER, null, 0)), boosts);
    var items = List.of(new PaidItem(PHO, "Phở", 100_000), new PaidItem(BEER, "Bia", 200_000));
    var lines = PointFormula.lines(rules, tier(30), PLACES, STORE, noon(), items);
    assertThat(lines.getFirst().boostName()).isEqualTo("Ba");
    assertThat(lines.getLast().tenths()).isEqualTo(10);
    assertThat(points(rules, noon(), items)).isEqualTo(9_000);
  }

  /** AC6. */
  @Test
  void anOvernightBoostBelongsToTheDayItStarts() {
    var late = rules(10, List.of(), List.of(boost("Khuya", 20, "22:00", "02:00", List.of(2))));
    var wednesday = TUESDAY.plusDays(1);
    assertThat(points(late, at(TUESDAY.atTime(21, 59)), paid(PHO, 10_000))).isEqualTo(100);
    assertThat(points(late, at(TUESDAY.atTime(22, 0)), paid(PHO, 10_000))).isEqualTo(200);
    assertThat(points(late, at(wednesday.atTime(1, 0)), paid(PHO, 10_000))).isEqualTo(200);
    assertThat(points(late, at(wednesday.atTime(2, 0)), paid(PHO, 10_000))).isEqualTo(100);
    assertThat(points(late, at(wednesday.atTime(23, 0)), paid(PHO, 10_000))).isEqualTo(100);
  }

  @Test
  void aBoostKeepsToItsDatesAndStores() {
    var here = new Boost("Tuần", 20, TUESDAY, TUESDAY, null, null, WEEK, List.of(STORE));
    var there = new Boost("Xa", 50, TUESDAY, TUESDAY, null, null, WEEK, List.of(UUID.randomUUID()));
    var rules = rules(10, List.of(), List.of(here, there));
    assertThat(points(rules, noon(), paid(PHO, 10_000))).isEqualTo(200);
    for (var day : List.of(TUESDAY.minusDays(1), TUESDAY.plusDays(1))) {
      assertThat(points(rules, at(day.atTime(12, 0)), paid(PHO, 10_000))).isEqualTo(100);
    }
  }

  /** AC7, AC8. */
  @Test
  void theMinimumAndTheCapComeLast() {
    var lines =
        PointFormula.lines(
            rules(100, List.of(), List.of()),
            tier(100),
            Map.of(),
            STORE,
            noon(),
            paid(PHO, 49_999));
    assertThat(PointFormula.result(lines, 50_000, null))
        .isEqualTo(new PointFormula.Result(49_999, true, false, 0));
    assertThat(PointFormula.result(lines, 49_999, 4_000L))
        .isEqualTo(new PointFormula.Result(49_999, false, true, 4_000));
    assertThat(PointFormula.result(lines, 0, 4_999L).capped()).isFalse();
  }

  /** AC18 và quy tắc 9: giữ lại ít hơn thì không bao giờ được nhiều điểm hơn, cao nhất 30%. */
  @Test
  void keepingLessNeverEarnsMore() {
    var random = new Random(18);
    for (int round = 0; round < 5_000; round++) {
      long minBill = random.nextInt(3) * 50_000L;
      Long cap = random.nextBoolean() ? null : 1L + random.nextInt(20_000);
      var lines = new ArrayList<PointFormula.Line>();
      for (int i = 0; i <= random.nextInt(5); i++) {
        lines.add(line(random.nextInt(500_000), random.nextInt(301), 10 + random.nextInt(41)));
      }
      var full = PointFormula.result(lines, minBill, cap);
      assertThat(full.points()).isBetween(0L, full.spent() * 3 / 10);
      assertThat(full.points()).isLessThanOrEqualTo(exact(lines).longValueExact());
      long before = full.points();
      for (int step = 0; step < 4; step++) {
        int i = random.nextInt(lines.size());
        var l = lines.get(i);
        lines.set(i, line(l.paid() * random.nextInt(4) / 4, l.permille(), l.tenths()));
        long now = PointFormula.result(lines, minBill, cap).points();
        assertThat(now).isLessThanOrEqualTo(before);
        before = now;
      }
      lines.replaceAll(l -> line(0, l.permille(), l.tenths()));
      assertThat(PointFormula.result(lines, minBill, cap).points()).isZero();
    }
  }

  private static BigInteger exact(List<PointFormula.Line> lines) {
    return lines.stream()
        .map(l ->
            BigInteger.valueOf(l.paid())
                .multiply(BigInteger.valueOf((long) l.permille() * l.tenths())))
        .reduce(BigInteger.ZERO, BigInteger::add)
        .divide(BigInteger.valueOf(10_000));
  }

  private static PointFormula.Line line(long paid, int permille, int tenths) {
    return new PointFormula.Line(PHO, "Phở", paid, permille, Basis.TIER, tenths, null);
  }

  private static long points(LoyaltyRules rules, FormulaClock at, List<PaidItem> items) {
    var lines = PointFormula.lines(rules, rules.tiers().getFirst(), PLACES, STORE, at, items);
    return PointFormula.result(lines, rules.limits().minBill(), rules.limits().maxPoints())
        .points();
  }

  private static LoyaltyRules rules(int permille, List<Rate> rates, List<Boost> boosts) {
    return new LoyaltyRules(true, 12, List.of(tier(permille)), rates, boosts, PointLimits.NONE);
  }

  private static Tier tier(int permille) {
    return new Tier("Thường", 0, permille);
  }

  private static Boost boost(
      String name, int tenths, @Nullable String from, @Nullable String to, List<Integer> days) {
    return new Boost(
        name, tenths, TUESDAY.minusDays(7), TUESDAY.plusDays(7), from, to, days, List.of());
  }

  private static List<PaidItem> paid(UUID item, long paid) {
    return List.of(new PaidItem(item, "Món", paid));
  }

  private static FormulaClock noon() {
    return at(TUESDAY.atTime(12, 0));
  }

  /** Chốt ngày lúc 04:00. */
  private static FormulaClock at(LocalDateTime clock) {
    return new FormulaClock(clock, clock.minusHours(4).toLocalDate());
  }
}
