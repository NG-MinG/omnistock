package vn.omnistock.promotion.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import vn.omnistock.ordering.BusinessDay;

/** Công thức tích điểm trên bill thật, docs/specs/CRM-6. */
class LoyaltyFormulaIT extends PromotionCase {
  private static final String PROGRAM = "/api/v1/loyalty/program";
  private static final String NO_LIMITS = limits(0, null, 1000, 100);

  private int version;

  @BeforeEach
  void readVersion() throws Exception {
    version = Math.toIntExact(number(read(PROGRAM, manager), "$.version"));
  }

  /** AC3, AC4: mức riêng của mặt hàng, của nhóm, và mặt hàng thêm vào nhóm sau. */
  @Test
  void ownRatesReachTheBill() throws Exception {
    change("[" + itemRate(shirt, 0) + "]", "[]", NO_LIMITS);
    var order = mixed(1, 2);
    assertThat(number(read(memberOf(order), cashier), "$.member.earning")).isEqualTo(5_000);
    finish(order);
    assertThat(points()).isEqualTo(5_000);

    change("[" + itemRate(shirt, 0) + "," + categoryRate(100) + "]", "[]", NO_LIMITS);
    var added = goods("Bún khô", 100_000);
    finish(sellFor(line(added, 1) + "," + line(shirt, 1)));
    assertThat(points()).as("món mới theo nhóm 10%, áo riêng 0%").isEqualTo(15_000);
  }

  /** AC5 và phần giải thích ở sổ điểm. */
  @Test
  void theHighestRunningBoostIsUsedAndExplained() throws Exception {
    change(
        "[" + itemRate(shirt, 0) + "]",
        "["
            + boost("Đôi", 20, today(), today().plusDays(3))
            + ","
            + boost("Ba", 30, today(), today())
            + ","
            + boost("Tuần sau", 20, today().plusDays(7), today().plusDays(8))
            + "]",
        NO_LIMITS);
    var states = JsonPath.<List<String>>read(read(PROGRAM, manager), "$.boosts[*].state");
    assertThat(states).containsExactly("RUNNING", "RUNNING", "UPCOMING");
    finish(mixed(1, 1));
    assertThat(points()).isEqualTo(15_000);

    var entry = number(ledger(), "$.entries[0].id");
    var path = "/api/v1/loyalty/members/" + guest + "/entries/" + entry;
    var why = read(path, manager);
    assertThat(JsonPath.<List<String>>read(why, "$.lines[*].basis")).containsOnly("TIER", "ITEM");
    assertThat(JsonPath.<List<String>>read(why, "$.lines[?(@.points > 0)].boostName"))
        .containsExactly("Ba");
    assertThat(number(why, "$.points")).isEqualTo(15_000);
    assertThat(status(get(path), cashier, null)).isEqualTo(403);
    assertThat(status(get(path), member("MANAGER", shop.store2()), null)).isEqualTo(404);
    var other = enrol("Anh Nam", "0912345678");
    assertThat(status(get(path.replace(guest.toString(), other.toString())), manager, null))
        .isEqualTo(404);
  }

  /** AC7, AC8. */
  @Test
  void aSmallBillEarnsNothingButCountsTowardsTheTierAndABigOneStopsAtTheCap() throws Exception {
    change("[]", "[]", limits(100_001, 12_000L, 1000, 100));
    finish(shirtsFor(guest, 1));
    assertThat(points()).isZero();
    assertThat(number(ledger(), "$.standing.spent")).isEqualTo(100_000);
    finish(shirtsFor(guest, 3));
    assertThat(points()).isEqualTo(12_000);
  }

  /** AC10. */
  @Test
  void returningTakesBackExactlyWhatThoseGoodsEarned() throws Exception {
    var plain = goods("Thuốc", 100_000);
    change("[" + itemRate(shirt, 100) + "," + itemRate(plain, 0) + "]", "[]", NO_LIMITS);
    var first = sellFor(line(plain, 1) + "," + line(shirt, 1));
    finish(first);
    assertThat(points()).isEqualTo(10_000);
    takeBack(first, "Thuốc", 1, 100_000L);
    assertThat(points()).as("món 0% về thì không thu điểm").isEqualTo(10_000);
    assertThat(number(ledger(), "$.standing.spent")).isEqualTo(100_000);
    takeBack(first, "Áo", 1, 100_000L);
    assertThat(points()).isZero();
    assertThat(number(ledger(), "$.standing.spent")).isZero();
  }

  /** AC11, AC12. */
  @Test
  void returnsUseTheFormulaOfTheDayTheBillClosed() throws Exception {
    change(
        "[]", "[" + boost("Đôi", 20, today(), today()) + "]", limits(150_000, 25_000L, 1000, 100));
    var order = shirtsFor(guest, 4);
    finish(order);
    assertThat(points()).as("40.000, chạm trần").isEqualTo(25_000);
    change("[" + itemRate(shirt, 0) + "]", "[]", NO_LIMITS);
    takeBack(order, "Áo", 1, 100_000L);
    assertThat(points()).as("còn 300.000 vẫn chạm trần").isEqualTo(25_000);
    takeBack(order, "Áo", 1, 100_000L);
    assertThat(points()).isEqualTo(20_000);
    takeBack(order, "Áo", 1, 100_000L);
    assertThat(points()).as("còn 100.000, dưới mức tối thiểu").isZero();
  }

  /** AC13 và quy tắc 11. */
  @Test
  void pointsPayOnlyTheirShareOfTheBill() throws Exception {
    grant(500_000);
    change("[]", "[]", limits(0, null, 20_000, 50));
    var order = shirtsFor(guest, 2);
    var offered = read(memberOf(order), cashier);
    assertThat(number(offered, "$.member.leastUse")).isEqualTo(20_000);
    assertThat(number(offered, "$.member.mostUse")).isEqualTo(100_000);
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(101_000)))
        .isEqualTo("409 POINTS_TOO_MANY");
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(19_000)))
        .isEqualTo("409 POINTS_TOO_FEW");
    assertThat(points()).isEqualTo(500_000);
    assertThat(total(order)).isEqualTo(200_000);

    var use = UUID.randomUUID();
    ok(put(usePoints(order, use)), cashier, pointsJson(100_000));
    change("[]", "[]", limits(0, null, 20_000, 10));
    ok(put(usePoints(order, use)), cashier, pointsJson(100_000));
    assertThat(total(order)).as("luật đổi sau không đụng bill đã dùng").isEqualTo(100_000);

    cancelOne(order);
    assertThat(total(order)).as("bill còn 100.000, điểm trả nhiều nhất một nửa").isEqualTo(50_000);
    finish(order);
    assertThat(points()).as("trả lại 50.000, tích 5% của 50.000").isEqualTo(452_500);
  }

  /** AC14. */
  @Test
  void carelessFormulasAreRefused() throws Exception {
    var tooHigh =
        json(
            "[" + itemRate(shirt, 70) + "]",
            "[" + boost("Năm", 50, today(), today()) + "]",
            NO_LIMITS);
    var answer =
        call(put(PROGRAM), shop.owner(), tooHigh).getContentAsString(StandardCharsets.UTF_8);
    assertThat(JsonPath.<String>read(answer, "$.code")).isEqualTo("EARN_TOO_HIGH");
    // Hạng Vàng 10% đứng trước và cũng vượt: nói đúng dòng đó.
    assertThat(JsonPath.<String>read(answer, "$.detail")).contains("Vàng", "10%", "nhân 5", "Năm");
    for (var boosts :
        List.of(
            boost("Dài", 20, today(), today().plusDays(92)),
            boost("Ngược", 20, today(), today().minusDays(1)),
            boost("Lạ", 40, today(), today()),
            boost("Quên", 20, today(), today()).replaceFirst("\"endsOn\": \"[^\"]+\",", ""))) {
      assertThat(refusal(put(PROGRAM), shop.owner(), json("[]", "[" + boosts + "]", NO_LIMITS)))
          .as(boosts)
          .isEqualTo("400 VALIDATION_FAILED");
    }
    var twice = "[" + itemRate(shirt, 10) + "," + itemRate(shirt, 20) + "]";
    for (var body :
        List.of(
            json(twice, "[]", NO_LIMITS),
            json("[{\"permille\": 10}]", "[]", NO_LIMITS),
            json("[]", "[]", limits(0, 0L, 1000, 100)),
            json("[]", "[]", limits(0, null, 1500, 100)),
            json("[]", "[]", limits(0, null, 1000, 0)),
            // Trang bản cũ không biết mức riêng: không được âm thầm xóa.
            json("[]", "[]", NO_LIMITS).replace("\"rates\": [],", ""))) {
      assertThat(refusal(put(PROGRAM), shop.owner(), body)).isEqualTo("400 VALIDATION_FAILED");
    }
    ok(
        put(PROGRAM),
        shop.owner(),
        json("[]", "[" + boost("Vừa đủ", 30, today(), today().plusDays(91)) + "]", NO_LIMITS));
  }

  /** AC15. */
  @Test
  void onlyTheOwnerChangesAndOnlyWithThingsOfTheShop() throws Exception {
    var body = json("[]", "[]", limits(0, 9L, 1000, 100));
    for (var person : List.of(manager, cashier)) {
      assertThat(status(put(PROGRAM), person, body)).isEqualTo(403);
    }
    var stranger = "[{\"itemId\": \"%s\", \"permille\": 1}]".formatted(UUID.randomUUID());
    var strangeGroup = stranger.replace("itemId", "categoryId");
    var elsewhere =
        "["
            + boost("Xa", 20, today(), today())
                .replace("\"storeIds\": []", "\"storeIds\": [\"" + UUID.randomUUID() + "\"]")
            + "]";
    for (var wrong :
        List.of(
            json(stranger, "[]", NO_LIMITS),
            json(strangeGroup, "[]", NO_LIMITS),
            json("[]", elsewhere, NO_LIMITS))) {
      assertThat(status(put(PROGRAM), shop.owner(), wrong)).isEqualTo(404);
      assertThat(status(post(PROGRAM + "/trial"), manager, trial(wrong, 0, paid(shirt, 1000))))
          .isEqualTo(404);
    }
    var mine = trial(json("[]", "[]", NO_LIMITS), 0, paid(shirt, 1000));
    assertThat(status(post(PROGRAM + "/trial"), cashier, mine)).isEqualTo(403);
    var there = mine.replace(shop.store1().toString(), shop.store2().toString());
    assertThat(status(post(PROGRAM + "/trial"), manager, there)).isEqualTo(404);
    var strangeItem = mine.replace(shirt.toString(), UUID.randomUUID().toString());
    assertThat(status(post(PROGRAM + "/trial"), manager, strangeItem)).isEqualTo(404);
  }

  /** AC16. */
  @Test
  void savingTwiceIsRecordedOnceAndTwoOwnersDoNotOverwrite() throws Exception {
    long before = changesRecorded();
    var body = json("[" + itemRate(shirt, 10) + "]", "[]", NO_LIMITS);
    ok(put(PROGRAM), shop.owner(), body);
    ok(put(PROGRAM), shop.owner(), body);
    assertThat(changesRecorded()).isEqualTo(before + 1);
    var log = read("/api/v1/audit-entries?from=" + today() + "&to=" + today(), shop.owner());
    assertThat(JsonPath.<List<String>>read(log, "$.entries[0].changes[?(@.of == 'Áo')].to"))
        .containsExactly("10");

    version++;
    var second = member("OWNER");
    var statuses =
        overlap(
            "loyalty_program",
            shop.id(),
            () -> status(put(PROGRAM), shop.owner(), json("[]", "[]", limits(1, null, 1000, 100))),
            () -> status(put(PROGRAM), second, json("[]", "[]", limits(2, null, 1000, 100))));
    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
  }

  /** AC17: thử ra đúng số điểm của bill thật, và không ghi gì. */
  @Test
  void theTrialMatchesRealBills() throws Exception {
    var random = new Random(17);
    var cheap = goods("Kẹo", 7_777);
    for (int i = 0; i < 6; i++) {
      var rates =
          "["
              + itemRate(cheap, random.nextInt(60))
              + (random.nextBoolean() ? "," + categoryRate(random.nextInt(60)) : "")
              + "]";
      int[] factors = {15, 20, 30};
      var boosts =
          random.nextBoolean()
              ? "[" + boost("Đợt", factors[random.nextInt(3)], today(), today()) + "]"
              : "[]";
      var limits =
          limits(random.nextInt(2) * 60_000L, random.nextBoolean() ? null : 9_000L, 1000, 100);
      var body = json(rates, boosts, limits);
      int shirts = 1 + random.nextInt(3);
      int sweets = 1 + random.nextInt(9);
      long before = rowsWritten();
      int tier = JsonPath.<String>read(ledger(), "$.standing.tier.name").equals("Vàng") ? 1 : 0;
      var tried =
          ok(
              post(PROGRAM + "/trial"),
              manager,
              trial(
                  body, tier, paid(shirt, 100_000L * shirts) + "," + paid(cheap, 7_777L * sweets)));
      assertThat(rowsWritten()).isEqualTo(before);
      change(rates, boosts, limits);
      long had = points();
      var order = sellFor(line(shirt, shirts) + "," + line(cheap, sweets));
      assertThat(number(read(memberOf(order), cashier), "$.member.earning"))
          .isEqualTo(number(tried, "$.points"));
      finish(order);
      assertThat(points() - had).as(body).isEqualTo(number(tried, "$.points"));
    }
  }

  /** AC9, AC18: voucher chỉ giảm một mặt hàng cộng dùng điểm, trả hết từng cái thì về 0. */
  @Test
  void aBillReturnedPieceByPieceEndsAtZero() throws Exception {
    var hat = goods("Mũ", 33_333);
    change(
        "[" + itemRate(hat, 35) + "]", "[" + boost("Rưỡi", 15, today(), today()) + "]", NO_LIMITS);
    grant(50_000);
    ok(
        put("/api/v1/vouchers/" + UUID.randomUUID()),
        shop.owner(),
        """
        {"code": "CHIAO", "name": "Áo", "percent": 10, "amount": 1000000, "minSubtotal": 0,
         "startsOn": "%1$s", "endsOn": "%1$s", "maxUses": 9, "oncePerCustomer": false,
         "itemIds": ["%2$s"]}\
        """
            .formatted(today(), shirt));
    var order = sellFor(line(shirt, 2) + "," + line(hat, 3));
    ok(
        put(inStore("/orders/" + order + "/vouchers/" + UUID.randomUUID())),
        cashier,
        "{\"code\": \"CHIAO\"}");
    ok(put(usePoints(order)), cashier, pointsJson(20_000));
    long paid = total(order);
    assertThat(paid).isEqualTo(2 * 90_000 + 99_999 - 20_000);
    finish(order);
    long earned = points() - 30_000;
    assertThat(number(read(memberOf(order), cashier), "$.member.earned")).isEqualTo(earned);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql("select sum(paid) from point_entry_line").query(Long.class).single()))
        .isEqualTo(paid);

    long left = earned;
    for (var name : List.of("Mũ", "Áo", "Mũ", "Áo", "Mũ")) {
      takeBack(order, name, 1, null);
      long now = number(read(memberOf(order), cashier), "$.member.earned");
      assertThat(now).isBetween(0L, left);
      left = now;
    }
    assertThat(left).isZero();
    assertThat(points()).as("điểm đã dùng về lại đủ").isEqualTo(50_000);
    assertThat(number(ledger(), "$.standing.spent")).isZero();
  }

  /** Quy tắc 13: hoàn tiền không kèm hàng thì thu theo tỷ lệ. */
  @Test
  void aRefundWithoutGoodsTakesAProportion() throws Exception {
    change("[]", "[]", limits(0, 6_000L, 1000, 100));
    var order = shirtsFor(guest, 2);
    var payment = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/payments/" + payment)),
        cashier,
        "{\"amount\": 200000, \"tendered\": 200000}");
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
    assertThat(points()).isEqualTo(6_000);
    var refund = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + payment + "/refunds/" + refund)),
        cashier,
        "{\"amount\": 50000, \"reason\": \"Áo bẩn\"}");
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    assertThat(points()).isEqualTo(4_500);
  }

  /** AC19. */
  @Test
  void whatABillWasEarnedWithCannotBeRewritten() throws Exception {
    change(
        "[" + itemRate(shirt, 10) + "]", "[" + boost("Đôi", 20, today(), today()) + "]", NO_LIMITS);
    finish(shirtsFor(guest, 1));
    for (var table :
        List.of("point_entry_line", "loyalty_rate", "loyalty_boost", "loyalty_boost_store")) {
      for (var sql :
          List.of("delete from " + table, "update " + table + " set tenant_id = tenant_id")) {
        assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
            .as(sql)
            .isInstanceOf(DataAccessException.class);
      }
    }
  }

  private void change(String rates, String boosts, String limits) throws Exception {
    var saved = ok(put(PROGRAM), shop.owner(), json(rates, boosts, limits));
    version = Math.toIntExact(number(saved, "$.version"));
  }

  private String json(String rates, String boosts, String limits) {
    return """
    {"enabled": true, "months": 12, "version": %d, "tiers": [
      {"name": "Thành viên", "minSpent": 0, "permille": 50},
      {"name": "Vàng", "minSpent": 1000000, "permille": 100}],
     "rates": %s, "boosts": %s, "limits": %s}\
    """
        .formatted(version, rates, boosts, limits);
  }

  private static String limits(
      long minBill, @Nullable Long maxPoints, long minUse, int maxUsePercent) {
    return "{\"minBill\": %d, \"maxPoints\": %s, \"minUse\": %d, \"maxUsePercent\": %d}"
        .formatted(minBill, maxPoints, minUse, maxUsePercent);
  }

  private static String itemRate(UUID item, int permille) {
    return "{\"itemId\": \"%s\", \"permille\": %d}".formatted(item, permille);
  }

  private String categoryRate(int permille) throws Exception {
    return "{\"categoryId\": \"%s\", \"permille\": %d}".formatted(category(), permille);
  }

  private static String boost(String name, int tenths, LocalDate from, LocalDate to) {
    return """
    {"name": "%s", "tenths": %d, "startsOn": "%s", "endsOn": "%s", "storeIds": []}\
    """
        .formatted(name, tenths, from, to);
  }

  private String trial(String program, int tier, String items) {
    return "{\"program\": %s, \"tier\": %d, \"storeId\": \"%s\", \"at\": \"%s\", \"items\": [%s]}"
        .formatted(
            program, tier, shop.store1(), BusinessDay.clockAt(Instant.now()).withNano(0), items);
  }

  private static String paid(UUID item, long paid) {
    return "{\"itemId\": \"%s\", \"paid\": %d}".formatted(item, paid);
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  /** Phở mang đi không trả lại được, nên bill trộn bán ở quầy. */
  private UUID mixed(int bowls, int shirts) throws Exception {
    return sellFor(line(goods("Phở gói", 100_000), bowls) + "," + line(shirt, shirts));
  }

  private UUID sellFor(String lines) throws Exception {
    var order = UUID.randomUUID();
    ok(put(inStore("/counter-sales/" + order)), cashier, "{\"lines\": [" + lines + "]}");
    attach(order, guest);
    return order;
  }

  private UUID category() throws Exception {
    return UUID.nameUUIDFromBytes(shop.id().toString().getBytes("UTF-8"));
  }

  private UUID goods(String name, long price) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category(), name, price));
    return id;
  }

  /** {@code amount} trống: hỏi máy chủ còn hoàn được bao nhiêu cho từng cái. */
  private void takeBack(UUID order, String name, int quantity, @Nullable Long amount)
      throws Exception {
    var returnable = read(inStore("/orders/" + order + "/returns"), cashier);
    var line =
        JsonPath.<List<Map<String, Object>>>read(returnable, "$.lines[?(@.name == '" + name + "')]")
            .getFirst();
    long due = amount == null ? share(line, quantity) : amount;
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": %d, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": %d, "exchange": []}\
        """
            .formatted(line.get("lineId"), quantity, due));
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
  }

  private static long share(Map<String, Object> line, int quantity) {
    long paid = ((Number) line.get("paid")).longValue();
    long sold = ((Number) line.get("quantity")).longValue();
    long before = ((Number) line.get("returned")).longValue();
    return paid * (before + quantity) / sold - ((Number) line.get("refunded")).longValue();
  }

  private void cancelOne(UUID order) throws Exception {
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }

  private long changesRecorded() throws Exception {
    return asAdmin()
        .sql("select count(*) from audit_log where tenant_id = ? and action = ?")
        .params(shop.id(), "LOYALTY_PROGRAM_CHANGED")
        .query(Long.class)
        .single();
  }

  private long rowsWritten() {
    return List.of("audit_log", "point_entry", "point_entry_line", "loyalty_rate").stream()
        .collect(
            Collectors.summingLong(t ->
                asAdmin()
                    .sql("select count(*) from " + t + " where tenant_id = ?")
                    .param(shop.id())
                    .query(Long.class)
                    .single()));
  }
}
