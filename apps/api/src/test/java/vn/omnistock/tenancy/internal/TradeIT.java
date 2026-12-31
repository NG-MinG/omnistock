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
  private static String trade(String value) {
    return "{\"trade\": \"" + value + "\"}";
  }

  private String seenBy(UUID person) throws Exception {
    return JsonPath.read(read("/api/v1/me/tenants", person), "$[0].trade");
  }

  private long audited() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = 'TRADE_CHANGED'")
                .query(Long.class)
                .single());
  }

  @Test
  void ownerChangesTradeEveryoneSeesItAndResendingChangesNothing() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    assertThat(seenBy(cashier)).isEqualTo("FOOD");

    ok(put("/api/v1/trade"), shop.owner(), trade("RETAIL"));
    ok(put("/api/v1/trade"), shop.owner(), trade("RETAIL"));

    assertThat(seenBy(cashier)).isEqualTo("RETAIL");
    assertThat(audited()).isEqualTo(1);
  }

  @Test
  void onlyTheOwnerOfThisShopChangesIt() throws Exception {
    var manager = member("MANAGER", shop.store1());
    var cashier = member("CASHIER", shop.store1());
    var other = openShop();

    assertThat(call(put("/api/v1/trade"), manager, trade("RETAIL")).getStatus()).isEqualTo(403);
    assertThat(call(put("/api/v1/trade"), cashier, trade("RETAIL")).getStatus()).isEqualTo(403);
    ok(put("/api/v1/trade"), shop.owner(), trade("BOTH"));

    assertThat(seenBy(other.owner())).isEqualTo("FOOD");
  }

  /** AC6. */
  @Test
  void aLineHidesPartsUntilTheOwnerSaysOtherwise() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    ok(put("/api/v1/trade"), shop.owner(), trade("RETAIL"));
    assertThat(hidden(cashier)).containsExactly("SHOW_APPOINTMENTS", "SHOW_QUOTES", "SHOW_BUFFET");
    ok(put("/api/v1/trade"), shop.owner(), line("RETAIL", "GROCERY"));
    ok(put("/api/v1/trade"), shop.owner(), line("RETAIL", "GROCERY"));
    assertThat(audited()).isEqualTo(2);
    assertThat(JsonPath.<String>read(read("/api/v1/me/tenants", cashier), "$[0].line"))
        .isEqualTo("GROCERY");
    assertThat(hidden(cashier))
        .containsExactly(
            "SHOW_APPOINTMENTS", "SHOW_QUOTES", "SHOW_BUFFET", "SHOW_WEB_ORDERS", "SHOW_CHANNELS");
    assertThat(
            JsonPath.<List<Integer>>read(
                read("/api/v1/settings", shop.owner()), "$[?(@.name == 'SHOW_CHANNELS')].standard"))
        .containsExactly(0);

    ok(
        put("/api/v1/settings"),
        shop.owner(),
        "{\"changes\": [{\"name\": \"SHOW_CHANNELS\", \"value\": 1}]}");
    assertThat(hidden(cashier))
        .containsExactly("SHOW_APPOINTMENTS", "SHOW_QUOTES", "SHOW_BUFFET", "SHOW_WEB_ORDERS");
    ok(put("/api/v1/trade"), shop.owner(), line("RETAIL", "MATERIALS"));
    assertThat(hidden(cashier))
        .containsExactly("SHOW_APPOINTMENTS", "SHOW_BUFFET", "SHOW_WEB_ORDERS", "SHOW_OFFERS");
    ok(put("/api/v1/trade"), shop.owner(), line("RETAIL", "SERVICES"));
    assertThat(hidden(cashier)).containsExactly("SHOW_QUOTES", "SHOW_BUFFET", "SHOW_WEB_ORDERS");
  }

  /** AC7. */
  @Test
  void aLineOutsideItsTradeIsRefused() throws Exception {
    assertThat(status(put("/api/v1/trade"), shop.owner(), line("FOOD", "GROCERY"))).isEqualTo(400);
    assertThat(status(put("/api/v1/trade"), shop.owner(), line("RETAIL", "BANK"))).isEqualTo(400);
    // Đủ mọi ngành: database có danh sách riêng.
    for (var line : BusinessLine.values()) {
      ok(put("/api/v1/trade"), shop.owner(), line(line.trade().name(), line.name()));
    }
  }

  private List<String> hidden(UUID person) throws Exception {
    return JsonPath.read(read(inStore("/rules"), person), "$.hidden");
  }

  private static String line(String trade, String line) {
    return "{\"trade\": \"%s\", \"line\": \"%s\"}".formatted(trade, line);
  }

  @Test
  void unknownOrMissingTradeIsRefused() throws Exception {
    assertThat(call(put("/api/v1/trade"), shop.owner(), trade("BANK")).getStatus()).isEqualTo(400);
    assertThat(call(put("/api/v1/trade"), shop.owner(), "{}").getStatus()).isEqualTo(400);
    assertThat(seenBy(shop.owner())).isEqualTo("FOOD");
  }
}
