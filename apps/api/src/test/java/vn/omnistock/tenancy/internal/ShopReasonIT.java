package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/TEN-10-ly-do-rieng. */
class ShopReasonIT extends ShopIT {
  private static final String PATH = "/api/v1/reasons";

  private static String labels(String... labels) {
    return "{\"labels\": [%s]}"
        .formatted(String.join(", ", List.of(labels).stream().map(l -> "\"" + l + "\"").toList()));
  }

  private List<String> seenBy(UUID user, String use) throws Exception {
    var all =
        JsonPath.<List<List<String>>>read(
            read(PATH, user), "$[?(@.usedFor == '%s')].labels".formatted(use));
    return all.isEmpty() ? List.of() : all.getFirst();
  }

  private long changes() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = 'REASONS_CHANGED'")
                .query(Long.class)
                .single());
  }

  @Test
  void staffReadTheListInTheOwnersOrder() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    ok(put(PATH + "/CANCEL"), shop.owner(), labels(" Khách  về sớm ", "Đổ món"));
    ok(put(PATH + "/CANCEL"), shop.owner(), labels("Khách về sớm", "Đổ món"));
    assertThat(changes()).isEqualTo(1);
    assertThat(seenBy(cashier, "CANCEL")).containsExactly("Khách về sớm", "Đổ món");
    assertThat(seenBy(cashier, "DISCOUNT")).isEmpty();

    ok(put(PATH + "/CANCEL"), shop.owner(), labels());
    assertThat(seenBy(cashier, "CANCEL")).isEmpty();
    assertThat(changes()).isEqualTo(2);
  }

  @Test
  void onlyTheOwnerChangesItAndOtherShopsSeeNothing() throws Exception {
    for (var role : List.of("MANAGER", "CASHIER")) {
      var person = member(role, shop.store1());
      assertThat(status(put(PATH + "/CANCEL"), person, labels("Đổ món"))).isEqualTo(403);
    }
    ok(put(PATH + "/CANCEL"), shop.owner(), labels("Đổ món"));
    shop = openShop();
    assertThat(seenBy(shop.owner(), "CANCEL")).isEmpty();
  }

  @Test
  void aBadListIsRefusedWhole() throws Exception {
    ok(put(PATH + "/RETURN"), shop.owner(), labels("Rách bao bì"));
    for (var bad :
        List.of(
            labels("1", "2", "3", "4", "5", "6", "7"),
            labels("Đổ món", " "),
            labels("a".repeat(41)),
            labels("Đổ món", "đổ  MÓN"),
            "{\"labels\": [null]}",
            "{}")) {
      assertThat(status(put(PATH + "/RETURN"), shop.owner(), bad)).as(bad).isEqualTo(400);
    }
    assertThat(status(put(PATH + "/NOPE"), shop.owner(), labels("Đổ món"))).isEqualTo(400);
    assertThat(seenBy(shop.owner(), "RETURN")).containsExactly("Rách bao bì");
  }
}
