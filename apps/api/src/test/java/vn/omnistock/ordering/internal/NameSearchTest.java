package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class NameSearchTest {
  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "ao den l | Áo thun (Đen, L) | true",
        "ao den l | Áo thun (Đen, M) | false",
        "ĐEN áo | Áo thun (Đen, L) | true",
        "th | Áo thun | true",
        "hun | Áo thun | false",
        "cola 330 | Coca-Cola 330ml | true",
        "phở | Pho bo | true",
        "pho bo ga | Phở bò | false",
      })
  void everyTypedWordStartsAWordOfTheName(String typed, String name, boolean found) {
    assertThat(new NameSearch(typed).matches(name)).isEqualTo(found);
  }

  @Test
  void punctuationAloneFindsNothing() {
    assertThat(new NameSearch("--").matches("Áo thun")).isFalse();
  }
}
