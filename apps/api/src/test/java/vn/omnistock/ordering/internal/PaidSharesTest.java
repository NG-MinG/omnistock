package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import vn.omnistock.ordering.internal.PaidShares.Charge;

class PaidSharesTest {
  @Test
  void theRemainderGoesToTheLargestLine() {
    var a = charge(30_000);
    var b = charge(50_000);
    var c = charge(20_000);
    assertThat(PaidShares.of(List.of(a, b, c), 10_001).values())
        .containsExactly(27_000L, 44_999L, 18_000L);
  }

  @Test
  void giftsCostNothingAndTakeNoShareOfTheDiscount() {
    var gift = new Charge(UUID.randomUUID(), 40_000, true);
    var paid = charge(60_000);
    assertThat(PaidShares.of(List.of(gift, paid), 50_000).values()).containsExactly(0L, 50_000L);
    assertThat(PaidShares.of(List.of(gift), 40_000).values()).containsExactly(0L);
  }

  @Test
  void sharesAlwaysAddUpToWhatWasPaid() {
    var random = new Random(20261223);
    for (int round = 0; round < 2_000; round++) {
      var charges = new ArrayList<Charge>();
      int size = 1 + random.nextInt(12);
      long top = random.nextBoolean() ? 3 : 50_000_000_000L; // giá bé hơn phần lẻ, và giá rất lớn
      for (int i = 0; i < size; i++) {
        charges.add(new Charge(UUID.randomUUID(), random.nextLong(top), random.nextInt(4) == 0));
      }
      long gross = charges.stream().mapToLong(Charge::amount).sum();
      long gifts = charges.stream().filter(Charge::gift).mapToLong(Charge::amount).sum();
      long discount = gifts + random.nextLong(gross - gifts + 1);
      var paid = PaidShares.of(charges, discount);
      assertThat(paid.values()).allMatch(p -> p >= 0);
      assertThat(paid.values().stream().mapToLong(Long::longValue).sum())
          .isEqualTo(gross - discount);
    }
  }

  /** AC4 của docs/specs/CRM-5. */
  @Test
  void aNarrowVoucherIsBorneOnlyByWhatItCovers() {
    var shirt = charge(100_000);
    var bowl = charge(50_000);
    var gift = new Charge(UUID.randomUUID(), 30_000, true);
    var lines = List.of(shirt, bowl, gift);
    var covered = Set.of(shirt.lineId());
    assertThat(PaidShares.of(lines, 80_000, covered, 50_000).values())
        .containsExactly(50_000L, 50_000L, 0L);
    // Thêm 20.000 điểm: chia cho cả hai theo số còn lại.
    assertThat(PaidShares.of(lines, 100_000, covered, 50_000).values())
        .containsExactly(40_000L, 40_000L, 0L);
  }

  /** AC9 của docs/specs/CRM-5. */
  @Test
  void narrowSharesAddUpToo() {
    var random = new Random(20261225);
    for (int round = 0; round < 2_000; round++) {
      var charges = new ArrayList<Charge>();
      int size = 1 + random.nextInt(12);
      long top = random.nextBoolean() ? 3 : 50_000_000_000L;
      for (int i = 0; i < size; i++) {
        charges.add(new Charge(UUID.randomUUID(), random.nextLong(top), random.nextInt(4) == 0));
      }
      var covered =
          charges.stream()
              .filter(c -> !c.gift() && random.nextBoolean())
              .collect(Collectors.toMap(Charge::lineId, Charge::amount));
      long eligible = covered.values().stream().mapToLong(Long::longValue).sum();
      long off = random.nextLong(eligible + 1);
      long gross = charges.stream().mapToLong(Charge::amount).sum();
      long gifts = charges.stream().filter(Charge::gift).mapToLong(Charge::amount).sum();
      long points = random.nextBoolean() ? 0 : random.nextLong(gross - gifts - off + 1);
      var paid = PaidShares.of(charges, gifts + off + points, covered.keySet(), off);
      assertThat(paid.values()).allMatch(p -> p >= 0);
      assertThat(paid.values().stream().mapToLong(Long::longValue).sum())
          .isEqualTo(gross - gifts - off - points);
      if (points == 0) {
        assertThat(charges)
            .filteredOn(c -> !c.gift() && !covered.containsKey(c.lineId()))
            .allMatch(c -> paid.getOrDefault(c.lineId(), -1L) == c.amount());
      }
    }
  }

  private static Charge charge(long amount) {
    return new Charge(UUID.randomUUID(), amount, false);
  }
}
