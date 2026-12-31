package vn.omnistock.promotion.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import vn.omnistock.ordering.BusinessDay;

/** Voucher trong docs/specs/CRM-2. */
class VoucherIT extends PromotionCase {
  @Test
  void aPercentVoucherStopsAtItsCeiling() throws Exception {
    var voucher = create("TET10", 10, 30_000, 0, 100, false);
    var small = shirts(2);
    var id = UUID.randomUUID();
    ok(put(use(small, id)), cashier, code("TET10"));
    ok(put(use(small, id)), cashier, code("TET10"));
    assertThat(refusal(put(use(small, id)), cashier, code("KHAC")))
        .isEqualTo("409 DISCOUNT_REUSED");
    assertThat(total(small)).isEqualTo(180_000);
    var big = shirts(10);
    ok(put(use(big)), cashier, code("TET10"));
    assertThat(total(big)).isEqualTo(970_000);
    finish(big);
    var row = row(voucher);
    assertThat(number(row, "$.uses")).isEqualTo(2);
    assertThat(number(row, "$.discounted")).isEqualTo(30_000);
    var uses = read("/api/v1/vouchers/" + voucher + "/uses", manager);
    assertThat(JsonPath.<List<Object>>read(uses, "$")).hasSize(2);
  }

  @Test
  void theLastUseGoesToOneBill() throws Exception {
    var voucher = create("MOT", null, 20_000, 0, 1, false);
    var first = use(shirts(1));
    var second = use(shirts(1));
    var statuses =
        overlap(
            "voucher",
            voucher,
            () -> status(put(first), cashier, code("MOT")),
            () -> status(put(second), manager, code("MOT")));
    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    assertThat(refusal(put(use(shirts(1))), cashier, code("MOT"))).isEqualTo("409 VOUCHER_USED_UP");
    assertThat(JsonPath.<String>read(row(voucher), "$.state")).isEqualTo("USED_UP");
  }

  @Test
  void oncePerCustomerNeedsAPhoneAndHoldsAcrossBills() throws Exception {
    create("MOI", null, 20_000, 0, 100, true);
    assertThat(refusal(put(use(shirts(1))), cashier, code("MOI"))).isEqualTo("409 MEMBER_NEEDED");
    var nameless = UUID.randomUUID();
    ok(
        put("/api/v1/customers/" + nameless),
        manager,
        "{\"name\": \"Khách\", \"marketing\": false, \"creditLimit\": 0, \"creditDays\": 30}");
    assertThat(refusal(put(use(shirtsFor(nameless, 1))), cashier, code("MOI")))
        .isEqualTo("409 MEMBER_NEEDED");
    var order = shirtsFor(guest, 1);
    var id = UUID.randomUUID();
    ok(put(use(order, id)), cashier, code("MOI"));
    assertThat(refusal(put(memberOf(order)), cashier, memberJson(null)))
        .isEqualTo("409 BENEFIT_IN_USE");
    assertThat(refusal(put(use(shirtsFor(guest, 1))), cashier, code("MOI")))
        .isEqualTo("409 VOUCHER_USED");
    ok(put(removed(id)), cashier, null);
    ok(put(use(shirtsFor(guest, 1))), cashier, code("MOI"));
  }

  @Test
  void belowTheMinimumItGivesNothingAndTheUseComesBack() throws Exception {
    var voucher = create("TU100", null, 20_000, 100_000, 5, false);
    assertThat(refusal(put(use(bowls(1))), cashier, code("TU100")))
        .isEqualTo("409 VOUCHER_MINIMUM");
    var order = bowls(2);
    ok(put(use(order)), cashier, code("TU100"));
    assertThat(total(order)).isEqualTo(80_000);
    cancelOne(order);
    assertThat(total(order)).isEqualTo(50_000);
    assertThat(number(row(voucher), "$.uses")).isEqualTo(1);
    finish(order, "takeaways");
    assertThat(number(row(voucher), "$.uses")).isZero();
  }

  @Test
  void afterPrintingAVoucherWaitsAndHoldsItsPlace() throws Exception {
    create("CHO", null, 20_000, 0, 1, false);
    var order = shirts(1);
    print(order);
    var id = UUID.randomUUID();
    ok(put(use(order, id)), cashier, code("CHO"));
    assertThat(total(order)).isEqualTo(100_000);
    assertThat(refusal(put(use(shirts(1))), cashier, code("CHO"))).isEqualTo("409 VOUCHER_USED_UP");
    var waiting = read(inStore("/discounts"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].kind")).isEqualTo("VOUCHER");
    assertThat(JsonPath.<String>read(waiting, "$[0].note")).isEqualTo("CHO");
    ok(put(decision(id)), manager, REJECT);
    ok(put(use(shirts(1))), cashier, code("CHO"));
  }

  @Test
  void oneBillTakesAVoucherOrADiscountNotBoth() throws Exception {
    create("A20", null, 20_000, 0, 9, false);
    var order = shirts(1);
    ok(put(use(order)), cashier, code("A20"));
    var manual = inStore("/orders/" + order + "/discounts/" + UUID.randomUUID());
    assertThat(
            refusal(
                put(manual), shop.owner(), "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}"))
        .isEqualTo("409 DISCOUNT_EXISTS");
    assertThat(refusal(put(use(order)), cashier, code("A20"))).isEqualTo("409 DISCOUNT_EXISTS");
  }

  @Test
  void datesAndStoppingAreRespected() throws Exception {
    create("SAU", null, 1_000, 0, 9, false, 1, 5);
    assertThat(refusal(put(use(shirts(1))), cashier, code("SAU")))
        .isEqualTo("409 VOUCHER_NOT_STARTED");
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                shop.owner(),
                json("CU", null, 1_000, 0, 9, false, -5, -1)))
        .isEqualTo("400 VALIDATION_FAILED");
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                shop.owner(),
                json("CUROI", null, 1_000, 0, 9, false, -5, -1)))
        .isEqualTo("400 VOUCHER_ENDED");
    var voucher = create("DUNG", null, 1_000, 0, 9, false);
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                shop.owner(),
                json("DUNG", null, 2_000, 0, 9, false, 0, 1)))
        .isEqualTo("409 CODE_TAKEN");
    assertThat(
            refusal(put(path(voucher)), shop.owner(), json("DUNG", null, 2_000, 0, 9, false, 0, 1)))
        .isEqualTo("409 VOUCHER_FIXED");
    var order = shirts(1);
    ok(put(use(order)), cashier, code("DUNG"));
    ok(put(path(voucher) + "/stopped"), manager, null);
    ok(put(path(voucher) + "/stopped"), manager, null);
    assertThat(refusal(put(use(shirts(1))), cashier, code("DUNG")))
        .isEqualTo("409 VOUCHER_UNKNOWN");
    assertThat(total(order)).isEqualTo(99_000);
    create("DUNG", null, 2_000, 0, 9, false);
  }

  @Test
  void onlyTheOwnerCreatesAndOthersSeeNothing() throws Exception {
    var body = json("TOI", 100, 1_000_000, 0, 9, false, 0, 1);
    for (var person : List.of(cashier, manager, member("SELLER", shop.store1()))) {
      assertThat(status(put(path(UUID.randomUUID())), person, body)).isEqualTo(403);
    }
    assertThat(status(get("/api/v1/vouchers"), cashier, null)).isEqualTo(403);
    var voucher = create("TOI", null, 1_000, 0, 9, false);
    assertThat(status(put(path(voucher) + "/stopped"), cashier, null)).isEqualTo(403);
    shop = openShop();
    assertThat(status(get(path(voucher) + "/uses"), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(path(voucher) + "/stopped"), shop.owner(), null)).isEqualTo(404);
    assertThat(read("/api/v1/vouchers", shop.owner())).isEqualTo("[]");
  }

  @Test
  void theTermsCannotBeRewritten() throws Exception {
    create("CUNG", null, 1_000, 0, 9, false);
    for (var sql :
        List.of(
            "update voucher set amount = 9",
            "update voucher set max_uses = 99",
            "update voucher set days = '{1}'",
            "update voucher set from_time = '01:00', to_time = '02:00'",
            "update voucher_store set store_id = store_id",
            "delete from voucher_store",
            "delete from voucher",
            "delete from voucher_use")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .isInstanceOf(DataAccessException.class);
    }
  }

  @Test
  void theListDoesNotQueryPerVoucher() throws Exception {
    createWith("MOT1", stores(shop.store1()));
    long one = statementsFor(() -> read("/api/v1/vouchers", manager));
    for (int i = 0; i < 4; i++) {
      createWith("NHIEU" + i, stores(shop.store1(), shop.store2()) + ", " + items(shirt, pho));
    }
    assertThat(statementsFor(() -> read("/api/v1/vouchers", manager))).isEqualTo(one);
  }

  /** CRM-4. */
  @Test
  void aVoucherOfOneStoreIsRefusedAtAnother() throws Exception {
    var there = createWith("KHAC", stores(shop.store2()));
    var order = shirts(1);
    assertThat(refusal(put(use(order)), cashier, code("KHAC")))
        .isEqualTo("409 VOUCHER_WRONG_STORE");
    assertThat(total(order)).isEqualTo(100_000);
    assertThat(number(row(there), "$.uses")).isZero();
    createWith("DAY", stores(shop.store1(), shop.store2()));
    ok(put(use(order)), cashier, code("DAY"));
    assertThat(total(order)).isEqualTo(99_000);

    var stranger = openShop();
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                shop.owner(),
                jsonWith("LAQUAN", stores(stranger.store1()))))
        .startsWith("404");
  }

  /** CRM-4. */
  @Test
  void aVoucherWorksOnlyInItsHoursButKeepsWhatItGave() throws Exception {
    var now = BusinessDay.clockAt(Instant.now());
    var later = createWith("SAUNAY", clock(now.plusHours(2), now.plusHours(3)));
    assertThat(JsonPath.<String>read(row(later), "$.state")).isEqualTo("WAITING");
    assertThat(refusal(put(use(shirts(1))), cashier, code("SAUNAY")))
        .isEqualTo("409 VOUCHER_WRONG_TIME");
    var day = today().getDayOfWeek().getValue();
    var otherDay = createWith("KHACTHU", "\"days\": [%d]".formatted((day + 2) % 7 + 1));
    assertThat(JsonPath.<String>read(row(otherDay), "$.state")).isEqualTo("WAITING");
    assertThat(refusal(put(use(shirts(1))), cashier, code("KHACTHU")))
        .isEqualTo("409 VOUCHER_WRONG_TIME");

    var voucher = createWith("BAYGIO", clock(now.minusHours(1), now.plusHours(1)));
    assertThat(JsonPath.<String>read(row(voucher), "$.state")).isEqualTo("RUNNING");
    var order = shirts(1);
    ok(put(use(order)), cashier, code("BAYGIO"));
    asAdmin()
        .sql("update voucher set from_time = ?, to_time = ? where id = ?")
        .params(now.plusHours(2).toLocalTime(), now.plusHours(3).toLocalTime(), voucher)
        .update();
    assertThat(refusal(put(use(shirts(1))), cashier, code("BAYGIO")))
        .isEqualTo("409 VOUCHER_WRONG_TIME");
    assertThat(total(order)).isEqualTo(99_000);
    finish(order);
    assertThat(number(row(voucher), "$.discounted")).isEqualTo(1_000);
  }

  /** CRM-4. */
  @Test
  void conditionsAreOptionalCheckedAndPartOfTheTerms() throws Exception {
    var plain = row(create("NHUCU", null, 1_000, 0, 9, false));
    assertThat(JsonPath.<List<Object>>read(plain, "$.spec.storeIds")).isEmpty();
    assertThat(JsonPath.<Object>read(plain, "$.spec.from")).isNull();
    assertThat(JsonPath.<List<Integer>>read(plain, "$.spec.days")).hasSize(7);
    for (var wrong :
        List.of(
            "\"from\": \"10:00\"",
            "\"to\": \"10:00\"",
            "\"from\": \"10:00\", \"to\": \"10:00\"",
            "\"from\": \"25:00\", \"to\": \"10:00\"",
            "\"days\": []",
            "\"days\": [8]")) {
      assertThat(refusal(put(path(UUID.randomUUID())), shop.owner(), jsonWith("SAI", wrong)))
          .as(wrong)
          .isEqualTo("400 VALIDATION_FAILED");
    }
    var id = createWith("DEM", "\"from\": \"22:00\", \"to\": \"02:00\", \"days\": [6, 5, 5]");
    ok(
        put(path(id)),
        shop.owner(),
        jsonWith("DEM", "\"from\": \"22:00\", \"to\": \"02:00\", \"days\": [5, 6]"));
    assertThat(refusal(put(path(id)), shop.owner(), jsonWith("DEM", "\"days\": [5, 6]")))
        .isEqualTo("409 VOUCHER_FIXED");
    assertThat(JsonPath.<String>read(row(id), "$.spec.from")).isEqualTo("22:00");
  }

  /** CRM-5, AC1 tới AC5. */
  @Test
  void aVoucherForSomeItemsCutsAndRefundsOnlyThose() throws Exception {
    var voucher = createNarrow("AO50", 50, 100_000, 140_000, items(shirt));
    assertThat(refusal(put(use(mixed(0, 3))), cashier, code("AO50")))
        .isEqualTo("409 VOUCHER_NO_ITEM");
    assertThat(refusal(put(use(mixed(1, 0))), cashier, code("AO50")))
        .isEqualTo("409 VOUCHER_MINIMUM");
    assertThat(number(row(voucher), "$.uses")).isZero();

    var order = mixed(1, 1);
    attach(order, guest);
    grant(20_000);
    ok(put(use(order)), cashier, code("AO50"));
    assertThat(total(order)).isEqualTo(100_000);
    ok(put(usePoints(order)), cashier, pointsJson(20_000));
    finish(order, "takeaways");
    // Áo còn 50.000, phở 50.000; điểm chia đều hai bên.
    giveBack(order, 1, 40_000);
    assertThat(number(row(voucher), "$.discounted")).isEqualTo(50_000);

    createNarrow("AO150", null, 150_000, 0, items(shirt));
    var capped = mixed(1, 2);
    ok(put(use(capped)), cashier, code("AO150"));
    assertThat(total(capped)).isEqualTo(100_000);
    ok(
        put(inStore("/order-lines/" + lineId(capped, 0) + "/gifts/" + UUID.randomUUID())),
        shop.owner(),
        "{\"quantity\": 1, \"reason\": \"APOLOGY\"}");
    assertThat(total(capped))
        .isEqualTo(100_000); // áo thành mặt hàng tặng, voucher không còn gì để giảm
    finish(capped, "takeaways");
    assertThat(
            JsonPath.<List<Integer>>read(
                read("/api/v1/vouchers", manager), "$[?(@.spec.code == 'AO150')].uses"))
        .containsExactly(0);
  }

  /** CRM-5, AC12. */
  @Test
  void aVoucherForAGroupCoversWhatJoinsItLater() throws Exception {
    var drinks = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + drinks),
        shop.owner(),
        "{\"name\": \"Đồ uống\", \"position\": 1, \"active\": true}");
    var tea = drink("Trà đào", 40_000, drinks);
    createNarrow("UONG50", 50, 100_000, 0, items(drinks).replace("itemIds", "categoryIds"));
    assertThat(refusal(put(use(mixed(1, 1))), cashier, code("UONG50")))
        .isEqualTo("409 VOUCHER_NO_ITEM");

    var coffee = drink("Cà phê", 30_000, drinks);
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        cashier,
        "{\"lines\": [%s, %s, %s]}".formatted(line(tea, 1), line(coffee, 1), line(pho, 1)));
    var use = use(order);
    ok(put(use), cashier, code("UONG50"));
    assertThat(total(order)).isEqualTo(35_000 + 50_000);

    drink("Nước suối", 10_000, drinks);
    ok(put(use), cashier, code("UONG50"));
    assertThat(total(order)).isEqualTo(35_000 + 50_000);

    assertThat(
            status(
                put(path(UUID.randomUUID())),
                shop.owner(),
                jsonWith("SAI", items(UUID.randomUUID()).replace("itemIds", "categoryIds"))))
        .isEqualTo(404);
  }

  /** CRM-5, AC6. */
  @Test
  void aVoucherForOneChannelIsRefusedOnOthers() throws Exception {
    createNarrow("ZALO10", 10, 50_000, 0, "\"channels\": [\"ZALO\"]");
    assertThat(refusal(put(use(shirts(1))), cashier, code("ZALO10")))
        .isEqualTo("409 VOUCHER_WRONG_CHANNEL");
    var chat = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + chat)),
        cashier,
        "{\"channel\": \"ZALO\", \"lines\": [%s]}".formatted(line(shirt, 1)));
    ok(put(use(chat)), cashier, code("ZALO10"));
    assertThat(total(chat)).isEqualTo(90_000);
  }

  /** CRM-5, AC7, AC8, AC10. */
  @Test
  void itemsAndChannelsAreCheckedAndFixed() throws Exception {
    var plain = row(create("TRON", null, 1_000, 0, 9, false));
    assertThat(JsonPath.<List<Object>>read(plain, "$.spec.itemIds")).isEmpty();
    assertThat(JsonPath.<List<Object>>read(plain, "$.spec.channels")).isEmpty();
    for (var channel : List.of("SHOPEE", "LAZADA", "TIKTOK_SHOP")) {
      assertThat(
              refusal(
                  put(path(UUID.randomUUID())),
                  shop.owner(),
                  jsonWith("SAI", "\"channels\": [\"" + channel + "\"]")))
          .isEqualTo("400 VALIDATION_FAILED");
    }
    var many = Stream.generate(UUID::randomUUID).limit(501).toArray(UUID[]::new);
    assertThat(refusal(put(path(UUID.randomUUID())), shop.owner(), jsonWith("SAI", items(many))))
        .isEqualTo("400 VALIDATION_FAILED");
    assertThat(
            status(
                put(path(UUID.randomUUID())),
                shop.owner(),
                jsonWith("SAI", items(shirt, UUID.randomUUID()))))
        .isEqualTo(404);
    var id = createWith("CHOT", items(shirt, pho));
    ok(put(path(id)), shop.owner(), jsonWith("CHOT", items(pho, shirt, pho)));
    assertThat(refusal(put(path(id)), shop.owner(), jsonWith("CHOT", items(shirt))))
        .isEqualTo("409 VOUCHER_FIXED");
    for (var sql :
        List.of(
            "DELETE FROM voucher_item",
            "DELETE FROM voucher_category",
            "UPDATE voucher_item SET item_id = item_id",
            "UPDATE voucher SET channels = '{}'",
            "UPDATE order_discount SET item_ids = NULL")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .isInstanceOf(DataAccessException.class);
    }
  }

  private UUID drink(String name, long price, UUID category) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true, "optionGroupIds": [], "goods": {"unit": "phần", "barcodes": []}}\
        """
            .formatted(category, name, price));
    return id;
  }

  private static String items(UUID... ids) {
    return stores(ids).replace("storeIds", "itemIds");
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private UUID mixed(int shirts, int bowls) throws Exception {
    var wanted = new ArrayList<String>();
    if (shirts > 0) {
      wanted.add(line(shirt, shirts));
    }
    if (bowls > 0) {
      wanted.add(line(pho, bowls));
    }
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        cashier,
        "{\"lines\": [" + String.join(", ", wanted) + "]}");
    return order;
  }

  private UUID createNarrow(String code, Integer percent, long amount, long min, String conditions)
      throws Exception {
    var id = UUID.randomUUID();
    var plain = json(code, percent, amount, min, 9, false, 0, 7);
    ok(
        put(path(id)),
        shop.owner(),
        plain.substring(0, plain.lastIndexOf('}')) + ", " + conditions + "}");
    return id;
  }

  /** AC16: tổng = (mặt hàng − tặng) − voucher − điểm, dù gọi, tặng, hủy, bỏ theo thứ tự nào. */
  @Test
  void theTotalAlwaysMatchesTheFormula() throws Exception {
    create("NGAU", 15, 40_000, 120_000, 1000, false);
    grant(1_000_000);
    var order = bowls(2);
    attach(order, guest);
    var random = new Random(20261224);
    record Line(int quantity, boolean gift) {}
    var lines = new ArrayList<>(List.of(new Line(2, false)));
    UUID voucher = null;
    UUID used = null;
    long points = 0;
    for (int step = 0; step < 40; step++) {
      long base = 50_000L * lines.stream().filter(l -> !l.gift()).mapToInt(Line::quantity).sum();
      long off = voucher == null || base < 120_000 ? 0 : Math.min(base * 15 / 100, 40_000);
      switch (random.nextInt(4)) {
        case 0 -> {
          int quantity = 1 + random.nextInt(3);
          ok(
              put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
              cashier,
              "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
                  .formatted(pho, quantity));
          lines.add(new Line(quantity, false));
        }
        case 1 -> {
          int pick = random.nextInt(lines.size());
          if (lines.size() > 1 && !lines.get(pick).gift()) {
            ok(
                put(inStore("/order-lines/" + lineId(order, pick) + "/gifts/" + UUID.randomUUID())),
                shop.owner(),
                "{\"quantity\": %d, \"reason\": \"APOLOGY\"}"
                    .formatted(lines.get(pick).quantity()));
            lines.set(pick, new Line(lines.get(pick).quantity(), true));
          }
        }
        case 2 -> {
          if (voucher != null) {
            ok(put(removed(voucher)), cashier, null);
            voucher = null;
          } else if (base >= 120_000) {
            voucher = UUID.randomUUID();
            ok(put(use(order, voucher)), cashier, code("NGAU"));
          }
        }
        default -> {
          if (used != null) {
            ok(put(removed(used)), cashier, null);
            used = null;
            points = 0;
          } else if (base - off >= 1_000) {
            used = UUID.randomUUID();
            points = 1_000L * (1 + random.nextInt((int) Math.min(200, (base - off) / 1_000)));
            ok(put(usePoints(order, used)), cashier, pointsJson(points));
          }
        }
      }
      base = 50_000L * lines.stream().filter(l -> !l.gift()).mapToInt(Line::quantity).sum();
      off = voucher == null || base < 120_000 ? 0 : Math.min(base * 15 / 100, 40_000);
      var view = view(order);
      assertThat(number(view, "$.total"))
          .as("bước " + step)
          .isEqualTo(base - off - Math.min(points, base - off));
      assertThat(
              JsonPath.<List<Number>>read(view, "$.discounts[*].value").stream()
                  .mapToLong(Number::longValue)
                  .sum())
          .as("các khoản cộng lại đúng bằng phần giảm, bước " + step)
          .isEqualTo(number(view, "$.subtotal") - number(view, "$.total"));
      assertThat(points()).as("bước " + step).isEqualTo(1_000_000 - points);
    }
  }

  // ---

  private String lineId(UUID order, int index) throws Exception {
    return JsonPath.read(view(order), "$.lines[" + index + "].id");
  }

  private void cancelOne(UUID order) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + lineId(order, 0) + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }

  private String row(UUID voucher) throws Exception {
    var all = read("/api/v1/vouchers", manager);
    var found = JsonPath.<List<Object>>read(all, "$[?(@.id == '%s')]".formatted(voucher));
    return JsonPath.parse(found.getFirst()).jsonString();
  }

  private UUID create(String code, Integer percent, long amount, long min, int uses, boolean once)
      throws Exception {
    return create(code, percent, amount, min, uses, once, 0, 7);
  }

  private UUID create(
      String code, Integer percent, long amount, long min, int uses, boolean once, int from, int to)
      throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(id)), shop.owner(), json(code, percent, amount, min, uses, once, from, to));
    return id;
  }

  private static String json(
      String code,
      Integer percent,
      long amount,
      long min,
      int uses,
      boolean once,
      int from,
      int to) {
    return """
    {"code": "%s", "name": "Khuyến mãi", "percent": %s, "amount": %d, "minSubtotal": %d,
     "startsOn": "%s", "endsOn": "%s", "maxUses": %d, "oncePerCustomer": %s}\
    """
        .formatted(
            code, percent, amount, min, today().plusDays(from), today().plusDays(to), uses, once);
  }

  /** Giảm 1.000, kèm điều kiện của CRM-4. */
  private UUID createWith(String code, String conditions) throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(id)), shop.owner(), jsonWith(code, conditions));
    return id;
  }

  private static String jsonWith(String code, String conditions) {
    var plain = json(code, null, 1_000, 0, 9, false, 0, 7);
    return plain.substring(0, plain.lastIndexOf('}')) + ", " + conditions + "}";
  }

  private static String stores(UUID... ids) {
    return Stream.of(ids)
        .map(id -> "\"" + id + "\"")
        .collect(Collectors.joining(", ", "\"storeIds\": [", "]"));
  }

  private static String clock(LocalDateTime from, LocalDateTime to) {
    var time = DateTimeFormatter.ofPattern("HH:mm");
    return "\"from\": \"%s\", \"to\": \"%s\"".formatted(from.format(time), to.format(time));
  }

  private static String path(UUID voucher) {
    return "/api/v1/vouchers/" + voucher;
  }

  private String use(UUID order, UUID id) {
    return inStore("/orders/" + order + "/vouchers/" + id);
  }

  private String use(UUID order) {
    return use(order, UUID.randomUUID());
  }

  private static String code(String code) {
    return "{\"code\": \"" + code + "\"}";
  }
}
