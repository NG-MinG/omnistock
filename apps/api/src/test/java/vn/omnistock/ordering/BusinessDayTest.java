package vn.omnistock.ordering;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import vn.omnistock.tenancy.TenantContext;

class BusinessDayTest {
  @Test
  void nightSalesBelongToThePreviousDay() {
    assertThat(BusinessDay.of(Instant.parse("2026-12-21T20:59:59Z"))) // 03:59 giờ Việt Nam
        .isEqualTo(LocalDate.of(2026, 12, 21));
    assertThat(BusinessDay.of(Instant.parse("2026-12-21T21:00:00Z"))) // 04:00
        .isEqualTo(LocalDate.of(2026, 12, 22));
  }

  @Test
  void aShopMayCloseItsDayAtAnotherHour() {
    var fiveInTheMorning = Instant.parse("2026-12-21T22:00:00Z");
    assertThat(BusinessDay.of(fiveInTheMorning)).isEqualTo(LocalDate.of(2026, 12, 22));
    assertThat(
            TenantContext.<LocalDate, RuntimeException>callAs(
                UUID.randomUUID(), 6, () -> BusinessDay.of(fiveInTheMorning)))
        .isEqualTo(LocalDate.of(2026, 12, 21));
  }

  @Test
  void theShopChoosesItsOwnClosingHour() {
    var fiveInTheMorning = Instant.parse("2026-12-21T22:00:00Z"); // 05:00 ngày 22
    assertThat(BusinessDay.of(fiveInTheMorning)).isEqualTo(LocalDate.of(2026, 12, 22));
    assertThat(
            TenantContext.<LocalDate, RuntimeException>callAs(
                UUID.randomUUID(), 6, () -> BusinessDay.of(fiveInTheMorning)))
        .isEqualTo(LocalDate.of(2026, 12, 21));
  }
}
