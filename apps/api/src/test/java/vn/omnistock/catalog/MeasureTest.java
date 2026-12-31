package vn.omnistock.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class MeasureTest {
  /** AC1 của docs/specs/CAT-12. */
  @Test
  void halfADongRoundsUp() {
    assertThat(Measure.share(185_000, 1_250)).isEqualTo(231_250);
    assertThat(Measure.share(33_333, 15)).isEqualTo(500);
    assertThat(Measure.share(100, 5)).isEqualTo(1);
    assertThat(Measure.share(100, 4)).isZero();
    assertThat(Measure.share(1_000_000_000, Measure.MOST)).isEqualTo(1_000_000_000_000L);
  }

  @Test
  void weightsReadTheVietnameseWay() {
    assertThat(Measure.KILOGRAM.label(1_250)).isEqualTo("1,25 kg");
    assertThat(Measure.METER.label(3_000)).isEqualTo("3 m");
    assertThat(Measure.LITER.label(5)).isEqualTo("0,005 lít");
    assertThat(Measure.KILOGRAM.label(1_000_000)).isEqualTo("1.000 kg");
  }
}
