package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;

/** docs/specs/TEN-18-lich-su-cau-hinh. */
class ConfigVersionIT extends ConfigIT {
  @Autowired private ConfigHistory recorder;

  private static String restoring(UUID version, String stamp, String... keep) {
    var kept = keep.length == 0 ? "" : "\"" + String.join("\", \"", keep) + "\"";
    return "{\"versionId\": \"%s\", \"stamp\": \"%s\", \"keep\": [%s]}"
        .formatted(version, stamp, kept);
  }

  private static String restore(UUID id) {
    return "/api/v1/config-restores/" + id;
  }

  private String difference(UUID version) throws Exception {
    return read("/api/v1/config-versions/" + version + "/difference", shop.owner());
  }

  private String stamp(UUID version) throws Exception {
    return JsonPath.read(difference(version), "$.stamp");
  }

  /** Trả về như trước lần đổi này, trả mã của bản mới. */
  private UUID restoreNow(UUID version, String... keep) throws Exception {
    var id = UUID.randomUUID();
    ok(put(restore(id)), shop.owner(), restoring(version, stamp(version), keep));
    return id;
  }

  /** AC1: thêm phần mới mà quên ghi lịch sử thì đỏ ở đây. */
  @Test
  void everyPartKeepsOneVersionPerSave() throws Exception {
    var edits = edits(shop.store1());
    assertThat(edits.keySet()).containsExactlyInAnyOrderElementsOf(ConfigKey.withHistory());
    for (var edit : edits.entrySet()) {
      edit(edit.getValue());
      edit(edit.getValue().path().contains("web-shop") ? again(edit.getValue()) : edit.getValue());
      var kept = history("part=" + edit.getKey());
      assertThat(strings(kept, "$.versions[*].cause"))
          .as("%s", edit.getKey())
          .containsExactly("EDIT");
      assertThat(strings(kept, "$.versions[0].changes[*].field")).isNotEmpty();
      assertThat(JsonPath.<String>read(kept, "$.versions[0].actorName")).isNotEmpty();
      var ofShop = List.of(ConfigKey.DAY_CLOSE, ConfigKey.REASONS).contains(edit.getKey());
      assertThat(JsonPath.<String>read(kept, "$.versions[0].storeId"))
          .isEqualTo(ofShop ? null : shop.store1().toString());
    }
    assertThat(versions()).isEqualTo(edits.size());
  }

  private static Edit again(Edit edit) {
    return new Edit(edit.path(), edit.body().replace("\"version\": null", "\"version\": 0"));
  }

  /** AC2, và quy tắc 2: nhiều mức trong một lần lưu là một bản. */
  @Test
  void aRefusedSaveLeavesNothingAndManyLevelsAreOneVersion() throws Exception {
    var bad =
        """
        {"changes": [{"name": "EXPIRY_SOON", "value": 14}, {"name": "KITCHEN_UNDO", "value": 16}]}\
        """;
    assertThat(refusal(put(SETTINGS), shop.owner(), bad)).isEqualTo("409 SETTING_OUT_OF_RANGE");
    assertThat(versions()).isZero();
    ok(put(SETTINGS), shop.owner(), bad.replace("16", "9"));
    var kept = history("");
    assertThat(strings(kept, "$.versions[*].id")).hasSize(1);
    assertThat(strings(kept, "$.versions[0].changes[*].field"))
        .containsExactly("EXPIRY_SOON", "KITCHEN_UNDO");
    assertThat(strings(kept, "$.versions[0].changes[*].from")).containsExactly(null, null);
    assertThat(strings(kept, "$.versions[0].changes[*].to")).containsExactly("14", "9");
  }

  /** AC3, AC4 cho mọi phần. */
  @Test
  void everyPartGoesBackAndForthAgain() throws Exception {
    for (var edit : edits(shop.store1()).entrySet()) {
      var part = edit.getKey();
      edit(edit.getValue());
      var version = latest(part);
      var changes = JsonPath.<List<Object>>read(history("part=" + part), "$.versions[0].changes");
      var undo = restoreNow(version);
      assertThat(latest(part)).isEqualTo(undo);
      assertThat(JsonPath.<String>read(history("part=" + part), "$.versions[0].cause"))
          .isEqualTo("RESTORE");
      assertThat(strings(difference(version), "$.changes[*].field")).as("%s", part).isEmpty();
      restoreNow(undo);
      // Trang đặt hàng không tự mở lại cửa nhận đơn, nên bớt một dòng so với lần đổi đầu.
      var redone = JsonPath.<List<Object>>read(history("part=" + part), "$.versions[0].changes");
      if (part == ConfigKey.WEB_SHOP) {
        assertThat(changes).containsAll(redone);
      } else {
        assertThat(redone).as("%s", part).isEqualTo(changes);
      }
    }
    assertThat(audited("CONFIG_RESTORED")).isEqualTo(2L * ConfigKey.withHistory().size());
    assertThat(audited("SERVICE_CHARGE_CHANGED")).isEqualTo(3);
  }

  /** AC5. */
  @Test
  void resendingNeverRestoresTwice() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var version = latest(ConfigKey.SERVICE_CHARGE);
    var id = UUID.randomUUID();
    var body = restoring(version, stamp(version));
    ok(put(restore(id)), shop.owner(), body);
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 7}");
    ok(put(restore(id)), shop.owner(), body);
    assertThat(read(inStore("/service-charge"), shop.owner())).contains("7");
    assertThat(versions()).isEqualTo(3);
    var other = restoring(latest(ConfigKey.SERVICE_CHARGE), stamp(version));
    assertThat(refusal(put(restore(id)), shop.owner(), other)).isEqualTo("409 RESTORE_REUSED");
  }

  /** AC6. */
  @Test
  void whatChangedSinceItWasSeenIsNotOverwritten() throws Exception {
    ok(put(inStore("/discount-policy")), shop.owner(), limits(50, 50));
    var version = latest(ConfigKey.DISCOUNT_LIMITS);
    var body = restoring(version, stamp(version));
    ok(put(inStore("/discount-policy")), shop.owner(), limits(10, 50));
    assertThat(refusal(put(restore(UUID.randomUUID())), shop.owner(), body))
        .isEqualTo("409 CONFIG_CHANGED");
    assertThat(read(inStore("/discount-policy"), shop.owner())).contains("10");
    assertThat(audited("CONFIG_RESTORED")).isZero();
  }

  /** AC6: cả hai đã xem cùng một giá trị rồi mới bấm. */
  @Test
  void onlyOneOfTwoAtTheSameTimeWins() throws Exception {
    ok(put(SETTINGS), shop.owner(), level(shop.store1(), "EXPIRY_SOON", 14));
    ok(put(SETTINGS), shop.owner(), level(shop.store1(), "KITCHEN_UNDO", 9));
    var both = strings(history(""), "$.versions[*].id").stream().map(UUID::fromString).toList();
    var results =
        overlapWhileHeld(
            ConfigKey.LEVELS,
            restoring(both.getFirst(), stamp(both.getFirst())),
            restoring(both.getLast(), stamp(both.getLast())));
    assertThat(results).containsExactlyInAnyOrder(200, 409);
    assertThat(audited("CONFIG_RESTORED")).isEqualTo(1);
    assertThat(versions()).isEqualTo(3);
  }

  private List<Integer> overlapWhileHeld(ConfigKey part, String first, String second)
      throws Exception {
    var sent = new ArrayList<Future<Integer>>();
    try (var pool = Executors.newFixedThreadPool(2)) {
      inTenant(
          shop.id(),
          () -> {
            recorder.lock(part, shop.store1());
            for (var body : List.of(first, second)) {
              sent.add(
                  pool.submit(() -> status(put(restore(UUID.randomUUID())), shop.owner(), body)));
            }
            awaitBlockedSessions(2);
            return null;
          });
      return List.of(sent.get(0).get(), sent.get(1).get());
    }
  }

  /** AC7. */
  @Test
  void aLevelLeftOutStaysAsItIs() throws Exception {
    var both =
        """
        {"changes": [{"name": "EXPIRY_SOON", "value": 14}, {"name": "KITCHEN_UNDO", "value": 9}]}\
        """;
    ok(put(SETTINGS), shop.owner(), both);
    restoreNow(latest(ConfigKey.LEVELS), "KITCHEN_UNDO");
    assertThat(strings(read(SETTINGS, shop.owner()), "$[?(@.shop != null)].name"))
        .containsExactly("KITCHEN_UNDO");
  }

  /** AC8. */
  @Test
  void levelsThatNoLongerFitAreSkippedByName() throws Exception {
    ok(put(SETTINGS), shop.owner(), level(null, "EXPIRY_SOON", 14));
    var old = UUID.randomUUID();
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    insert into config_version
                      (tenant_id, id, part, before, after, cause, actor_id, changed_at)
                    values (?, ?, 'LEVELS', '{"values": {"KITCHEN_UNDO": 99, "LONG_GONE": 1,
                      "CREDIT_TERM": 20}}', '{"values": {}}', 'EDIT', ?, now())\
                    """)
                .params(shop.id(), old, shop.owner())
                .update());
    assertThat(strings(difference(old), "$.skipped")).containsExactly("KITCHEN_UNDO", "LONG_GONE");
    var id = UUID.randomUUID();
    var done = ok(put(restore(id)), shop.owner(), restoring(old, stamp(old)));
    assertThat(strings(done, "$.skipped")).containsExactly("KITCHEN_UNDO", "LONG_GONE");
    assertThat(strings(read(SETTINGS, shop.owner()), "$[?(@.shop != null)].name"))
        .containsExactly("CREDIT_TERM");
  }

  /** AC9. */
  @Test
  void theWebShopNeverOpensItself() throws Exception {
    var path = inStore("/web-shop");
    ok(
        put(path),
        shop.owner(),
        webShop(true, 45, null).replace("\"booking\": false", "\"booking\": true"));
    var open = read(path, shop.owner());
    ok(put(path), shop.owner(), webShop(false, 20, 0));
    restoreNow(latest(ConfigKey.WEB_SHOP));
    var now = read(path, shop.owner());
    assertThat(number(now, "$.settings.leadMinutes")).isEqualTo(45);
    assertThat(JsonPath.<Boolean>read(now, "$.settings.accepting")).isFalse();
    assertThat(JsonPath.<Boolean>read(now, "$.settings.booking")).isFalse();
    assertThat(JsonPath.<String>read(now, "$.code")).isEqualTo(JsonPath.read(open, "$.code"));
  }

  @Test
  void aWebShopThatCannotWorkIsRefused() throws Exception {
    var path = inStore("/web-shop");
    ok(put(path), shop.owner(), webShop(false, 45, null));
    chargeByDistance(shop.store1());
    ok(put(path), shop.owner(), webShop(false, 45, 0));
    var byDistance = latest(ConfigKey.WEB_SHOP);
    assertThat(JsonPath.<String>read(difference(byDistance), "$.problem"))
        .isEqualTo("MAPS_NOT_READY");
    assertThat(
            refusal(
                put(restore(UUID.randomUUID())),
                shop.owner(),
                restoring(byDistance, stamp(byDistance))))
        .isEqualTo("409 MAPS_NOT_READY");

    var noWay =
        webShop(false, 45, 1)
            .replace(
                "\"pickup\": true, \"delivery\": true", "\"pickup\": false, \"delivery\": false");
    ok(put(path), shop.owner(), noWay);
    ok(put(path), shop.owner(), webShop(true, 45, 2));
    var shut = latest(ConfigKey.WEB_SHOP);
    assertThat(refusal(put(restore(UUID.randomUUID())), shop.owner(), restoring(shut, stamp(shut))))
        .isEqualTo("409 WEB_SHOP_NO_WAY");
  }

  /** AC10. */
  @Test
  void anOpenBillKeepsItsCharge() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    addTable(shop.store1(), "Bàn 1");
    var table = JsonPath.<String>read(at(shop.store1(), "/tables"), "$[0].id");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            shop.owner(),
            "{\"tableId\": \"%s\"}".formatted(table));
    var order = JsonPath.<String>read(opened, "$.orderId");
    restoreNow(latest(ConfigKey.SERVICE_CHARGE));
    assertThat(number(read(inStore("/orders/" + order), shop.owner()), "$.servicePercent"))
        .isEqualTo(5);
  }

  /** AC11. */
  @Test
  void onlyTheOwnerOfThisShopLooksOrRestores() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var version = latest(ConfigKey.SERVICE_CHARGE);
    var body = restoring(version, stamp(version));
    for (var role : List.of("MANAGER", "CASHIER", "WAITER")) {
      var person = member(role, shop.store1(), shop.store2());
      assertThat(status(get("/api/v1/config-versions"), person, null)).isEqualTo(403);
      assertThat(status(get("/api/v1/config-versions/" + version + "/difference"), person, null))
          .isEqualTo(403);
      assertThat(status(put(restore(UUID.randomUUID())), person, body)).isEqualTo(403);
    }
    var theirs = shop.store1();
    shop = openShop();
    assertThat(status(get("/api/v1/config-versions?storeId=" + theirs), shop.owner(), null))
        .isEqualTo(404);
    assertThat(status(get("/api/v1/config-versions?after=" + version), shop.owner(), null))
        .isEqualTo(404);
    assertThat(
            status(get("/api/v1/config-versions/" + version + "/difference"), shop.owner(), null))
        .isEqualTo(404);
    assertThat(status(put(restore(UUID.randomUUID())), shop.owner(), body)).isEqualTo(404);
    assertThat(strings(history(""), "$.versions[*].id")).isEmpty();
  }

  /** AC12. */
  @Test
  void theDatabaseKeepsHistoryAsItWas() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    for (var sql :
        List.of(
            "update config_version set cause = 'COPY'",
            "delete from config_version",
            "update config_copy set parts = '{LEVELS}'",
            "delete from config_copy")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .isInstanceOf(DataAccessException.class)
          .hasMessageContaining("permission denied");
    }
    var theirs = shop;
    shop = openShop();
    assertThat(versions()).isZero();
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            """
                            insert into config_version (tenant_id, id, store_id, part, before,
                              after, cause, actor_id, changed_at)
                            values (?, ?, ?, 'SERVICE_CHARGE', '{"percent": 0}',
                              '{"percent": 5}', 'EDIT', ?, now())\
                            """)
                        .params(shop.id(), UUID.randomUUID(), theirs.store1(), shop.owner())
                        .update()))
        .as("khóa ngoại ghép")
        .isInstanceOf(DataAccessException.class);
  }

  /** AC13. */
  @Test
  void theListIsPagedAndCostsTheSameHoweverLong() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 1}");
    read("/api/v1/config-versions", shop.owner());
    var one = statementsFor(() -> read("/api/v1/config-versions", shop.owner()));
    for (int percent = 2; percent <= 30; percent++) {
      ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": " + percent + "}");
    }
    for (int unit : List.of(500, 1000, 0)) {
      ok(put(inStore("/cash-rounding")), shop.owner(), "{\"unit\": " + unit + "}");
    }
    assertThat(statementsFor(() -> read("/api/v1/config-versions", shop.owner()))).isEqualTo(one);
    var first = history("");
    assertThat(strings(first, "$.versions[*].id")).hasSize(ConfigVersionService.PAGE);
    var second = history("after=" + JsonPath.read(first, "$.next"));
    assertThat(strings(second, "$.versions[*].id"))
        .hasSize(3)
        .doesNotContainAnyElementsOf(strings(first, "$.versions[*].id"));
    assertThat(JsonPath.<String>read(second, "$.next")).isNull();
    assertThat(strings(history("part=CASH_ROUNDING&part=DAY_CLOSE"), "$.versions[*].id"))
        .hasSize(3);
    assertThat(strings(history("storeId=" + shop.store2()), "$.versions[*].id")).isEmpty();
  }
}
