package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import vn.omnistock.ShopIT;

/** Tiêu chí AC3, AC4 của docs/specs/CHN-9. */
class ShareIT extends ShopIT {
  @DynamicPropertySource
  static void orderOrigin(DynamicPropertyRegistry registry) {
    registry.add("ORDER_ORIGIN", () -> "https://dat.example.test");
  }

  @Test
  void aLinkTellsWhatItSells() throws Exception {
    var code = openPage();
    var item = addItem("Phở", 50_000);
    ok(
        put("/api/v1/menu/items/" + item + "/channel-prices/FACEBOOK"),
        shop.owner(),
        "{\"price\": 45000}");

    var page = share(code);
    assertThat(page.getStatus()).isEqualTo(200);
    assertThat(page.getContentType()).isEqualTo("text/html;charset=UTF-8");
    assertThat(html(page))
        .contains("url=/#shop=" + code + "\"")
        .contains("og:url\" content=\"https://dat.example.test/s/" + code + "\"")
        .doesNotContain("<script");

    var query = "?from=facebook&item=" + item;
    assertThat(html(share(code + query)))
        .contains("og:title\" content=\"Phở – 45.000 ₫\"")
        .contains("url=/#shop=" + code + "&amp;from=facebook&amp;item=" + item + "\"");
    assertThat(html(share(code + "?item=" + item))).contains("Phở – 50.000 ₫");
  }

  @Test
  void nothingTypedBecomesMarkup() throws Exception {
    var code = openPage();
    var evil = addItem("<script>alert('1')</script>", 50_000);
    assertThat(html(share(code + "?item=" + evil)))
        .doesNotContain("<script")
        .contains("&lt;script");
    assertThat(html(share(code + "?from=%22%3E%3Cscript%3E&item=%22%3E%3Cb%3E&fbclid=abc")))
        .doesNotContain("<script", "<b>", "fbclid")
        .contains("url=/#shop=" + code + "\"");
  }

  @Test
  void deadLinksGoToThePageThatExplains() throws Exception {
    var code = openPage();
    var broken = share("khong-co");
    assertThat(broken.getStatus()).isEqualTo(302);
    assertThat(broken.getHeader("Location")).isEqualTo("/");
    ok(put(inStore("/web-shop/code")), shop.owner(), "{\"replaces\": \"" + code + "\"}");
    var old = share(code);
    assertThat(old.getStatus()).isEqualTo(302);
    assertThat(old.getHeader("Location")).isEqualTo("/#shop=" + code);
  }

  private String openPage() throws Exception {
    return JsonPath.read(
        ok(
            put(inStore("/web-shop")),
            shop.owner(),
            """
            {"accepting": true, "opensAt": 0, "closesAt": 1440, "pickup": true, "delivery": false,
             "leadMinutes": 30, "minTotal": 0, "checkStock": false,
             "zones": [], "feeBy": "ZONE", "distanceFees": []}\
            """),
        "$.code");
  }

  private MockHttpServletResponse share(String rest) throws Exception {
    return mvc.perform(get(java.net.URI.create("/api/v1/public/share/" + rest)))
        .andReturn()
        .getResponse();
  }

  private static String html(MockHttpServletResponse response) throws Exception {
    return response.getContentAsString(StandardCharsets.UTF_8);
  }
}
