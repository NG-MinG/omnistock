package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ShareCardTest {
  @Test
  void missingPartsAreLeftOut() {
    assertThat(new ShareCard("Quán A", null, null, null, "/#shop=x").html())
        .contains("<title>Quán A</title>")
        .doesNotContain("og:image", "og:url", "og:description", "null");
  }

  @Test
  void longTextIsCutBetweenCharacters() {
    var html = new ShareCard("A", "😀".repeat(300), "https://a.test/1", null, "/#shop=x").html();
    assertThat(html)
        .contains("😀".repeat(199) + "…\"")
        .contains("og:image\" content=\"https://a.test/1\"");
  }

  @Test
  void percentSignsAndQuotesAreJustText() {
    assertThat(new ShareCard("Giảm 50%s \"Tết\"", "100%", null, null, "/#shop=x").html())
        .contains("<title>Giảm 50%s &quot;Tết&quot;</title>", "content=\"100%\"");
  }
}
