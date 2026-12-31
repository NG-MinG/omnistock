package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static vn.omnistock.tenancy.internal.Plan.State.ACTIVE;
import static vn.omnistock.tenancy.internal.Plan.State.ENDING;
import static vn.omnistock.tenancy.internal.Plan.State.GRACE;
import static vn.omnistock.tenancy.internal.Plan.State.NONE;
import static vn.omnistock.tenancy.internal.Plan.State.READ_ONLY;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PlanTest {
  private static final LocalDate LAST = LocalDate.of(2027, 1, 31);

  @Test
  void eachDayFallsIntoOneState() {
    assertThat(Plan.stateOn(null, LAST)).isEqualTo(NONE);
    assertThat(Plan.stateOn(LAST, LocalDate.of(2027, 1, 16))).isEqualTo(ACTIVE);
    assertThat(Plan.stateOn(LAST, LocalDate.of(2027, 1, 17))).isEqualTo(ENDING);
    assertThat(Plan.stateOn(LAST, LAST)).as("ngày cuối vẫn dùng được").isEqualTo(ENDING);
    assertThat(Plan.stateOn(LAST, LocalDate.of(2027, 2, 1))).isEqualTo(GRACE);
    assertThat(Plan.stateOn(LAST, LocalDate.of(2027, 2, 7))).isEqualTo(GRACE);
    assertThat(Plan.stateOn(LAST, LocalDate.of(2027, 2, 8))).isEqualTo(READ_ONLY);
  }
}
