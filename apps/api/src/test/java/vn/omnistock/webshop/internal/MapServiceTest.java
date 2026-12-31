package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import vn.omnistock.webshop.internal.WebShop.Place;

class MapServiceTest {
  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "Thành phố Hồ Chí Minh | 227 Nguyễn Văn Cừ | 227 Nguyễn Văn Cừ, Thành phố Hồ Chí Minh",
        "Thành phố Hồ Chí Minh | 5 Lê Lợi, hồ chí minh | 5 Lê Lợi, hồ chí minh",
        "Thành phố Hồ Chí Minh | 5 Lê Lợi TP.HCM | 5 Lê Lợi TP.HCM",
        "Thành phố Hồ Chí Minh | 5 Lê Lợi, tỉnh Đồng Nai | 5 Lê Lợi, tỉnh Đồng Nai",
        "Tỉnh Nghệ An | 5 Lê Lợi | 5 Lê Lợi, Tỉnh Nghệ An",
        "'' | 5 Lê Lợi | 5 Lê Lợi",
      })
  void theSearchSaysWhichProvinceUnlessTheGuestDid(String region, String text, String asked) {
    assertThat(MapService.within(region, text)).isEqualTo(asked);
  }

  @Test
  void straightLineIsInMetres() {
    var from = new Place("A", "", 10_776_900, 106_700_900);
    var to = new Place("B", "", 10_762_600, 106_682_200);
    assertThat(from.straightTo(to)).isBetween(2_550L, 2_620L);
    assertThat(from.straightTo(from)).isZero();
  }

  @Test
  void theKeyNeverPrints() {
    var properties =
        new MapProperties(URI.create("http://localhost"), "khoa-ban-do", "k".repeat(32), 10);
    assertThat(properties.toString()).doesNotContain("khoa-ban-do", "kkkk");
    assertThat(properties.isSigned()).isTrue();
    assertThat(new MapProperties(properties.endpoint(), "co-khoa", "ngắn", 10).isSigned())
        .isFalse();
  }
}
