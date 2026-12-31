package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.omnistock.ShopIT;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

/** docs/specs/TEN-9-cau-hinh. */
class SettingIT extends ShopIT {
  private static final String PATH = "/api/v1/settings";

  @Autowired private Settings settings;

  private static String set(UUID store, Setting name, Object value) {
    return "{\"storeId\": %s, \"changes\": [{\"name\": \"%s\", \"value\": %s}]}"
        .formatted(store == null ? null : "\"" + store + "\"", name, value);
  }

  private int at(UUID store, Setting setting) {
    return inTenant(shop.id(), () -> settings.at(store).count(setting));
  }

  private long audited(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = ?")
                .param(action)
                .query(Long.class)
                .single());
  }

  @Test
  void everyStandardIsWithinItsOwnLimits() {
    assertThat(Setting.all()).allMatch(s -> s.allows(s.standard()));
  }

  @Test
  void aStoreFollowsTheShopUntilItHasItsOwnLevel() throws Exception {
    assertThat(at(shop.store1(), Setting.WEB_ORDER_WAITS)).isEqualTo(30);

    ok(put(PATH), shop.owner(), set(null, Setting.WEB_ORDER_WAITS, 45));
    ok(put(PATH), shop.owner(), set(shop.store2(), Setting.WEB_ORDER_WAITS, 10));
    assertThat(at(shop.store1(), Setting.WEB_ORDER_WAITS)).isEqualTo(45);
    assertThat(at(shop.store2(), Setting.WEB_ORDER_WAITS)).isEqualTo(10);

    ok(put(PATH), shop.owner(), set(shop.store2(), Setting.WEB_ORDER_WAITS, null));
    assertThat(at(shop.store2(), Setting.WEB_ORDER_WAITS)).isEqualTo(45);
    ok(put(PATH), shop.owner(), set(null, Setting.WEB_ORDER_WAITS, null));
    assertThat(at(shop.store2(), Setting.WEB_ORDER_WAITS)).isEqualTo(30);
  }

  @Test
  void resendingWritesNothingAndEveryChangeIsAudited() throws Exception {
    ok(put(PATH), shop.owner(), set(shop.store1(), Setting.EXPIRY_SOON, 14));
    ok(put(PATH), shop.owner(), set(shop.store1(), Setting.EXPIRY_SOON, 14));
    assertThat(audited("SETTING_CHANGED")).isEqualTo(1);
    ok(put(PATH), shop.owner(), set(shop.store1(), Setting.EXPIRY_SOON, null));
    assertThat(audited("SETTING_CHANGED")).isEqualTo(2);
  }

  @Test
  void oneBadChangeRefusesTheWholeForm() throws Exception {
    var body =
        """
        {"changes": [{"name": "EXPIRY_SOON", "value": 14}, {"name": "KITCHEN_UNDO", "value": 16}]}\
        """;
    assertThat(refusal(put(PATH), shop.owner(), body)).isEqualTo("409 SETTING_OUT_OF_RANGE");
    assertThat(at(shop.store1(), Setting.EXPIRY_SOON)).isEqualTo(7);
    assertThat(audited("SETTING_CHANGED")).isZero();
    assertThat(refusal(put(PATH), shop.owner(), set(shop.store1(), Setting.TIER_WINDOW, 90)))
        .isEqualTo("409 SETTING_SHOP_WIDE");
    assertThat(status(put(PATH), shop.owner(), "{\"changes\": []}")).isEqualTo(400);
    assertThat(status(put(PATH), shop.owner(), "{\"changes\": [{\"name\": \"NO\", \"value\": 1}]}"))
        .isEqualTo(400);
  }

  @Test
  void onlyTheOwnerChangesAndManagersDoNotSeeAlertLevels() throws Exception {
    var manager = member("MANAGER", shop.store1());
    var cashier = member("CASHIER", shop.store1());
    ok(put(PATH), shop.owner(), set(shop.store2(), Setting.EXPIRY_SOON, 14));
    for (var person : List.of(manager, cashier)) {
      assertThat(status(put(PATH), person, set(null, Setting.EXPIRY_SOON, 3))).isEqualTo(403);
      assertThat(status(put("/api/v1/day-close"), person, "{\"hour\": 5}")).isEqualTo(403);
    }
    assertThat(status(get(PATH), cashier, null)).isEqualTo(403);
    assertThat(read(PATH, shop.owner())).contains("ALERT_QUIET").contains(shop.store2().toString());
    assertThat(read(PATH, manager))
        .doesNotContain("ALERT")
        .doesNotContain(shop.store2().toString());
  }

  @Test
  void anotherShopNeitherReadsNorWritesThem() throws Exception {
    ok(put(PATH), shop.owner(), set(null, Setting.EXPIRY_SOON, 14));
    var mine = shop;
    shop = openShop();
    assertThat(refusal(put(PATH), shop.owner(), set(mine.store1(), Setting.EXPIRY_SOON, 3)))
        .startsWith("404");
    assertThat(at(shop.store1(), Setting.EXPIRY_SOON)).isEqualTo(7);
  }

  @Test
  void staffReadOnlyWhatTheirScreensNeed() throws Exception {
    var kitchen = member("KITCHEN", shop.store1());
    ok(put(PATH), shop.owner(), set(shop.store1(), Setting.SHOW_BOOKINGS, 0));
    var rules = read(inStore("/rules"), kitchen);
    assertThat(JsonPath.<List<String>>read(rules, "$.hidden"))
        .containsExactly("SHOW_BOOKINGS", "SHOW_APPOINTMENTS", "SHOW_QUOTES", "SHOW_BUFFET");
    assertThat(rules).doesNotContain("ALERT");
    assertThat(status(get("/api/v1/stores/" + shop.store2() + "/rules"), kitchen, null))
        .isEqualTo(404);
  }

  @Test
  void theDayClosesWhenTheShopSays() throws Exception {
    var fiveInTheMorning =
        LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))
            .plusDays(3)
            .atTime(5, 0)
            .atZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    book(fiveInTheMorning.toInstant().toString());
    assertThat(booked(fiveInTheMorning.toLocalDate())).isEqualTo(1);

    ok(put("/api/v1/day-close"), shop.owner(), "{\"hour\": 6}");
    ok(put("/api/v1/day-close"), shop.owner(), "{\"hour\": 6}");
    assertThat(audited("DAY_CLOSE_CHANGED")).isEqualTo(1);
    assertThat(number(read("/api/v1/me/tenants", shop.owner()), "$[0].dayClosesAt")).isEqualTo(6);

    book(fiveInTheMorning.toInstant().toString());
    assertThat(booked(fiveInTheMorning.toLocalDate())).as("ngày cũ giữ nguyên").isEqualTo(1);
    assertThat(booked(fiveInTheMorning.toLocalDate().minusDays(1))).isEqualTo(1);
    assertThat(status(put("/api/v1/day-close"), shop.owner(), "{\"hour\": 12}")).isEqualTo(400);
  }

  private void book(String startsAt) throws Exception {
    ok(
        put(inStore("/bookings/" + UUID.randomUUID())),
        shop.owner(),
        """
        {"guestName": "Chị Hoa", "phone": "0901234567", "guests": 2, "startsAt": "%s",
         "minutes": 60}\
        """
            .formatted(startsAt));
  }

  private long booked(LocalDate day) throws Exception {
    return number(read(inStore("/bookings?date=" + day), shop.owner()), "$.length()");
  }
}
