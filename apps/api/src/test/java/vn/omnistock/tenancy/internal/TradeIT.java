package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/TEN-8. */
class TradeIT extends ShopIT {
  private static final String PATH = "/api/v1/trade";

  private static String line(String line) {
    return "{\"line\": \"" + line + "\"}";
  }

  private String seenBy(UUID person) throws Exception {
    return JsonPath.read(read("/api/v1/me/tenants", person), "$[0].line");
  }

  private List<String> hidden(UUID person) throws Exception {
    return JsonPath.read(read(inStore("/rules"), person), "$.hidden");
  }

  private long audited() {
    return inTenant(shop.id(), () -> count("audit_log where action = 'TRADE_CHANGED'"));
  }

  @Test
  void ownerChangesTheLineEveryoneSeesItAndResendingChangesNothing() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    assertThat(seenBy(cashier)).isNull();

    ok(put(PATH), shop.owner(), line("FASHION"));
    ok(put(PATH), shop.owner(), line("FASHION"));

    assertThat(seenBy(cashier)).isEqualTo("FASHION");
    assertThat(audited()).isEqualTo(1);
  }

  @Test
  void onlyTheOwnerOfThisShopChangesIt() throws Exception {
    var other = openShop();
    for (var role : List.of("MANAGER", "CASHIER")) {
      var person = member(role, shop.store1());
      assertThat(status(put(PATH), person, line("FASHION"))).as(role).isEqualTo(403);
    }
    ok(put(PATH), shop.owner(), line("FASHION"));
    shop = other;
    assertThat(seenBy(shop.owner())).isNull();
  }

  /** AC6. */
  @Test
  void aLineHidesPartsUntilTheOwnerSaysOtherwise() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    assertThat(hidden(cashier)).containsExactly("SHOW_QUOTES");
    ok(put(PATH), shop.owner(), line("GROCERY"));
    assertThat(hidden(cashier)).containsExactly("SHOW_QUOTES", "SHOW_WEB_ORDERS", "SHOW_CHANNELS");
    assertThat(
            JsonPath.<List<Integer>>read(
                read("/api/v1/settings", shop.owner()), "$[?(@.name == 'SHOW_CHANNELS')].standard"))
        .containsExactly(0);

    setting("SHOW_CHANNELS", 1);
    assertThat(hidden(cashier)).containsExactly("SHOW_QUOTES", "SHOW_WEB_ORDERS");
    ok(put(PATH), shop.owner(), line("MATERIALS"));
    assertThat(hidden(cashier)).containsExactly("SHOW_WEB_ORDERS", "SHOW_OFFERS");
  }

  /** AC7. Đủ mọi ngành: database có danh sách riêng. */
  @Test
  void anUnknownLineIsRefusedAndEveryKnownOneIsStored() throws Exception {
    assertThat(status(put(PATH), shop.owner(), line("BANK"))).isEqualTo(400);
    assertThat(status(put(PATH), shop.owner(), line("EATERY"))).isEqualTo(400);
    for (var line : BusinessLine.values()) {
      ok(put(PATH), shop.owner(), line(line.name()));
      assertThat(seenBy(shop.owner())).isEqualTo(line.name());
    }
  }
}
