package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import vn.omnistock.catalog.MarketItems.Listing;

/** docs/specs/CHN-7, quy tắc 11. */
class ListingKeyTest {
  private static String code(String sku, String name, String variant) {
    return ListingKey.of(new Listing(sku, name, variant)).code();
  }

  @Test
  void theCodeWinsAndTheNameStandsInForIt() {
    assertThat(code("AO-1", "Áo", "Đỏ"))
        .isEqualTo("sku:AO-1")
        .isEqualTo(code("AO-1", "Áo mới", ""));
    assertThat(code(null, "Áo", "Đỏ")).isEqualTo("ten:Áo / Đỏ");
    assertThat(code("  ", "Áo", null)).isEqualTo("ten:Áo");
    assertThat(code(null, "Áo", "Đỏ")).isNotEqualTo(code(null, "Áo", "Xanh"));
    assertThat(code("Áo", null, null)).isNotEqualTo(code(null, "Áo", null));
  }

  @Test
  void spacesAndAccentFormsDoNotMakeAnotherItem() {
    assertThat(code(null, " A\u0301o\u00a0 thun\n", null)).isEqualTo(code(null, "Áo thun", null));
    assertThat(code("ao-1", null, null)).isNotEqualTo(code("AO-1", null, null));
  }
}
