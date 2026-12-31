package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Random;
import org.junit.jupiter.api.Test;

/** docs/specs/CHN-7, quy tắc 18 và AC10. */
class FilePriceTest {
  @Test
  void theOddDongGoesToAsFewPiecesAsPossible() {
    assertThat(FilePrice.split(100_000, 3))
        .containsExactly(new FilePrice(2, 33_333), new FilePrice(1, 33_334));
    assertThat(FilePrice.split(90_000, 3)).containsExactly(new FilePrice(3, 30_000));
    assertThat(FilePrice.split(0, 2)).containsExactly(new FilePrice(2, 0));
    assertThat(FilePrice.split(1, 2)).containsExactly(new FilePrice(1, 0), new FilePrice(1, 1));
  }

  @Test
  void theLinesAlwaysAddUpToTheFile() {
    var random = new Random(7);
    for (int i = 0; i < 10_000; i++) {
      long amount = random.nextLong(1_000_000_001L);
      int pieces = 1 + random.nextInt(ChannelImportService.MOST_PIECES);
      var split = FilePrice.split(amount, pieces);
      assertThat(split.stream().mapToLong(FilePrice::amount).sum()).isEqualTo(amount);
      assertThat(split.stream().mapToInt(FilePrice::quantity).sum()).isEqualTo(pieces);
      assertThat(split).hasSizeBetween(1, 2);
    }
  }
}
