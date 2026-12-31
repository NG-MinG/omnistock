package vn.omnistock.printing.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/PRN-1. */
class PrintIT extends ShopIT {
  private UUID cashier = UUID.randomUUID();
  private UUID manager = UUID.randomUUID();
  private UUID waiter = UUID.randomUUID();
  private UUID kitchen = UUID.randomUUID();
  private UUID keeper = UUID.randomUUID();
  private UUID pho = UUID.randomUUID();
  private UUID can = UUID.randomUUID();
  private UUID table = UUID.randomUUID();
  private UUID shift = UUID.randomUUID();
  private UUID order = UUID.randomUUID();
  private UUID round = UUID.randomUUID();

  @BeforeEach
  void aTableHasOrdered() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    keeper = member("WAREHOUSE", shop.store1(), shop.store2());
    pho = addItem("Phở", 50_000);
    can = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + can),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Bia", "price": 20000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "lon", "barcodes": []}}\
        """
            .formatted(
                JsonPath.<String>read(
                    read("/api/v1/menu", shop.owner()), "$.items[0].categoryId")));
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 500000}".formatted(drawer));
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var seated =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            waiter,
            "{\"tableId\": \"%s\"}".formatted(table));
    order = UUID.fromString(JsonPath.read(seated, "$.orderId"));
    ok(put(inStore("/orders/" + order + "/rounds/" + round)), waiter, lines(pho, 2));
  }

  @Test
  void everyKindIsLoggedOnceWithWhoAndHowManyTimes() throws Exception {
    var documents = oneOfEach();
    for (var document : documents.entrySet()) {
      ok(put(newPrint()), shop.owner(), printing(document.getKey(), document.getValue()));
    }
    var log = read(inStore("/prints"), shop.owner());
    assertThat(JsonPath.<List<String>>read(log, "$.prints[*].kind"))
        .containsExactlyInAnyOrderElementsOf(documents.keySet());
    assertThat(JsonPath.<List<Integer>>read(log, "$.prints[*].number")).containsOnly(1);
    assertThat(JsonPath.<List<String>>read(log, "$.prints[*].title")).doesNotContain("");
    assertThat(JsonPath.<List<String>>read(log, "$.prints[?(@.kind=='SHIFT')].day"))
        .containsExactly(BusinessDay.of(Instant.now()).toString());
    assertThat(JsonPath.<List<String>>read(log, "$.people[*].userId"))
        .containsExactly(shop.owner().toString());
  }

  /** Thiếu đúng việc của phiếu nào thì chỉ phiếu đó bị từ chối. */
  @Test
  void eachKindNeedsItsOwnDuty() throws Exception {
    var documents = oneOfEach();
    var duties =
        Map.of(
            "BILL", "BILL",
            "RECEIPT", "BILL",
            "KITCHEN", "ORDER,COOK",
            "DELIVERY", "ORDER,WEB_ORDER",
            "RETURN", "RETURN",
            "CASH_MOVE", "CASH_MOVE",
            "SHIFT", "DAY",
            "STOCK", "STOCK_IN",
            "QUOTE", "QUOTE");
    var check = new SoftAssertions();
    for (var document : documents.entrySet()) {
      var kind = document.getKey();
      var body = printing(kind, document.getValue());
      var less = managerWithout(duties.get(kind));
      check.assertThat(status(put(newPrint()), less, body)).as(kind + " đã tắt").isEqualTo(403);
      check.assertThat(status(put(newPrint()), manager, body)).as(kind + " đủ").isEqualTo(200);
      var driver = member("DRIVER", shop.store1());
      check.assertThat(status(put(newPrint()), driver, body)).as(kind + " tài xế").isEqualTo(403);
    }
    var bill = printing("BILL", documents.get("BILL"));
    check.assertThat(status(put(newPrint()), kitchen, bill)).isEqualTo(403);
    var ticket = printing("KITCHEN", round);
    check.assertThat(status(put(newPrint()), kitchen, ticket)).isEqualTo(200);
    check.assertThat(status(put(newPrint()), keeper, ticket)).isEqualTo(403);
    var quote = printing("QUOTE", documents.get("QUOTE"));
    check.assertThat(status(put(newPrint()), waiter, quote)).isEqualTo(403);
    check.assertAll();
  }

  @Test
  void sendingTwiceIsOnePrintAndASecondPrintIsNumbered() throws Exception {
    var print = newPrint();
    ok(put(print), cashier, printing("BILL", order));
    assertThat(number(ok(put(print), cashier, printing("BILL", order)), "$.number")).isEqualTo(1);
    assertThat(refusal(put(print), cashier, printing("KITCHEN", round)))
        .isEqualTo("409 PRINT_REUSED");
    assertThat(refusal(put(print), waiter, printing("BILL", order))).isEqualTo("409 PRINT_REUSED");
    assertThat(number(ok(put(newPrint()), waiter, printing("BILL", order)), "$.number"))
        .isEqualTo(2);
    assertThat(number(read(inStore("/orders/" + order), cashier), "$.billPrints")).isEqualTo(2);
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'PRINTED_AGAIN'")))
        .isEqualTo(1);
    var again = read(inStore("/prints?again=true"), manager);
    assertThat(JsonPath.<List<Integer>>read(again, "$.prints[*].number")).containsExactly(2);
  }

  @Test
  void twoPeoplePrintingTogetherGetDifferentNumbers() throws Exception {
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(newPrint()), cashier, printing("BILL", order)),
                () -> status(put(newPrint()), waiter, printing("BILL", order))))
        .containsExactly(200, 200);
    var log = read(inStore("/prints"), manager);
    assertThat(JsonPath.<List<Integer>>read(log, "$.prints[*].number"))
        .containsExactlyInAnyOrder(1, 2);
  }

  /** Bản cũ đếm tạm tính trên đơn mà không ghi sổ: lần in sau phải nối tiếp. */
  @Test
  void billsPrintedBeforeTheLogExistedKeepCounting() throws Exception {
    asAdmin()
        .sql("update sales_order set bill_prints = 2, bill_printed_at = now() where id = ?")
        .param(order)
        .update();
    assertThat(number(ok(put(newPrint()), cashier, printing("BILL", order)), "$.number"))
        .isEqualTo(3);
  }

  @Test
  void aReceiptNeedsTheMoneyAndABillNeedsADebt() throws Exception {
    assertThat(refusal(put(newPrint()), cashier, printing("RECEIPT", order)))
        .isEqualTo("409 NOT_PAID");
    pay(order, 60_000);
    assertThat(refusal(put(newPrint()), cashier, printing("RECEIPT", order)))
        .isEqualTo("409 NOT_PAID");
    pay(order, 40_000);
    assertThat(refusal(put(newPrint()), cashier, printing("BILL", order)))
        .isEqualTo("409 BILL_PAID");
    ok(put(newPrint()), cashier, printing("RECEIPT", order));
    assertThat(refusal(put(newPrint()), cashier, printing("DELIVERY", order)))
        .isEqualTo("409 NOT_A_DELIVERY");
  }

  @Test
  void aShiftIsPrintedAfterCountingByItsHolderOrWhoReadsTheDay() throws Exception {
    var slip = printing("SHIFT", shift);
    assertThat(refusal(put(newPrint()), cashier, slip)).isEqualTo("409 SHIFT_OPEN");
    closeShift();
    ok(put(newPrint()), cashier, slip);
    ok(put(newPrint()), manager, slip);
    assertThat(status(put(newPrint()), member("CASHIER", shop.store1()), slip)).isEqualTo(403);
  }

  @Test
  void eachKitchenAreaIsCountedApart() throws Exception {
    var grill = kitchenSlip("Nướng");
    assertThat(number(ok(put(newPrint()), kitchen, grill), "$.number")).isEqualTo(1);
    assertThat(number(ok(put(newPrint()), kitchen, kitchenSlip("Bar")), "$.number")).isEqualTo(1);
    assertThat(number(ok(put(newPrint()), waiter, grill), "$.number")).isEqualTo(2);
    assertThat(refusal(put(newPrint()), waiter, kitchenSlip("Bar").replace("KITCHEN", "BILL")))
        .isEqualTo("400 NO_PART");
  }

  @Test
  void anotherShopOrStoreSeesNothing() throws Exception {
    var mine = shop;
    ok(put(newPrint()), cashier, printing("BILL", order));
    var elsewhere = member("MANAGER", shop.store2());
    assertThat(status(get(inStore("/prints")), elsewhere, null)).isEqualTo(404);
    assertThat(status(get(inStore("/print-templates")), elsewhere, null)).isEqualTo(404);
    assertThat(status(put(newPrint()), elsewhere, printing("BILL", order))).isEqualTo(404);
    var wrongStore = "/api/v1/stores/" + shop.store2() + "/prints/" + UUID.randomUUID();
    for (var kind : List.of("BILL", "RECEIPT", "DELIVERY")) {
      assertThat(status(put(wrongStore), shop.owner(), printing(kind, order))).isEqualTo(404);
    }
    assertThat(status(put(wrongStore), shop.owner(), printing("KITCHEN", round))).isEqualTo(404);

    shop = openShop();
    for (var kind : List.of("BILL", "RETURN", "CASH_MOVE", "SHIFT", "STOCK", "QUOTE")) {
      assertThat(status(put(newPrint()), shop.owner(), printing(kind, order)))
          .as(kind)
          .isEqualTo(404);
    }
    assertThat(JsonPath.<List<Object>>read(read(inStore("/prints"), shop.owner()), "$.prints"))
        .isEmpty();
    shop = mine;
  }

  @Test
  void theLogCannotBeChanged() throws Exception {
    ok(put(newPrint()), cashier, printing("BILL", order));
    for (var sql : List.of("delete from print_log", "update print_log set number = 1")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void theLogIsReadInPagesAndFiltered() throws Exception {
    for (int i = 0; i < 3; i++) {
      ok(put(newPrint()), cashier, printing("BILL", order));
      ok(put(newPrint()), kitchen, printing("KITCHEN", round));
    }
    assertThat(readInPages(inStore("/prints"), manager, "$.prints[*]")).hasSize(6);
    var bills = read(inStore("/prints?kind=BILL"), manager);
    assertThat(number(bills, "$.prints.length()")).isEqualTo(3);
    var cooks = read(inStore("/prints?by=" + kitchen), manager);
    assertThat(JsonPath.<List<String>>read(cooks, "$.prints[*].kind")).containsOnly("KITCHEN");
    long few = statementsFor(() -> read(inStore("/prints?size=1"), manager));
    long many = statementsFor(() -> read(inStore("/prints?size=6"), manager));
    assertThat(many)
        .as("thêm dòng không thêm câu lệnh, trừ loại phiếu thứ hai")
        .isLessThanOrEqualTo(few + 2);
  }

  @Test
  void aTemplateKeepsWhatCannotBeHiddenAndRefusesStaleEdits() throws Exception {
    var path = inStore("/print-templates/BILL");
    var before = read(inStore("/print-templates"), waiter);
    assertThat(number(before, "$.length()")).isEqualTo(9);
    assertThat(JsonPath.<List<String>>read(before, "$[?(@.kind=='STOCK')].paper"))
        .containsExactly("A4");
    var saved = ok(put(path), manager, template("MM58", 0, "LOGO", "PHONE"));
    assertThat(number(saved, "$.version")).isEqualTo(1);
    assertThat(refusal(put(path), shop.owner(), template("A5", 0))).isEqualTo("409 EDIT_CONFLICT");
    assertThat(number(ok(put(path), shop.owner(), template("A5", 1)), "$.version")).isEqualTo(2);
    assertThat(status(put(path), manager, template("A5", 2, "TOTAL"))).isEqualTo(400);
    assertThat(
            refusal(put(inStore("/print-templates/KITCHEN")), manager, template("A5", 0, "LOGO")))
        .isEqualTo("400 PART_REQUIRED");
    assertThat(status(put(path), cashier, template("A4", 2))).isEqualTo(403);
    var other = read("/api/v1/stores/" + shop.store2() + "/print-templates", shop.owner());
    assertThat(JsonPath.<List<String>>read(other, "$[?(@.kind=='BILL')].paper"))
        .as("mẫu theo từng cửa hàng")
        .containsExactly("MM80");
  }

  // ---

  /** Mỗi loại một chứng từ in được. */
  private Map<String, UUID> oneOfEach() throws Exception {
    var documents = new LinkedHashMap<String, UUID>();
    documents.put("BILL", order);
    documents.put("KITCHEN", round);

    var sold = sale();
    pay(sold, 20_000);
    ok(put(inStore("/counter-sales/" + sold + "/handed-over")), cashier, null);
    documents.put("RECEIPT", sold);

    var line = JsonPath.<String>read(read(inStore("/orders/" + sold), cashier), "$.lines[0].id");
    var back = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + sold + "/returns/" + back)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": 20000, "exchange": []}\
        """
            .formatted(line));
    documents.put("RETURN", back);

    var delivered = sale();
    asAdmin()
        .sql("update sales_order set kind = 'DELIVERY' where id = ?")
        .param(delivered)
        .update();
    documents.put("DELIVERY", delivered);

    var spent = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift + "/movements/" + spent)),
        cashier,
        "{\"kind\": \"PAY_OUT\", \"amount\": 1000, \"reason\": \"Mua đá\"}");
    documents.put("CASH_MOVE", spent);
    closeShift();
    documents.put("SHIFT", shift);

    var beef = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + beef),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    var receipt = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + receipt)),
        keeper,
        "{\"kind\": \"RECEIPT\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 5}]}"
            .formatted(beef));
    documents.put("STOCK", receipt);

    var quote = UUID.randomUUID();
    ok(
        put(inStore("/quotes/" + quote)),
        cashier,
        """
        {"title": "Nhà anh Tư", "validUntil": "%s",
         "lines": [{"itemId": "%s", "quantity": 1}]}\
        """
            .formatted(BusinessDay.of(Instant.now()).plusDays(7), can));
    documents.put("QUOTE", quote);
    return documents;
  }

  private UUID sale() throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/counter-sales/" + id)), cashier, lines(can, 1));
    return id;
  }

  private void pay(UUID paid, long amount) throws Exception {
    ok(
        put(inStore("/orders/" + paid + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
  }

  private void closeShift() throws Exception {
    ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 500000}");
  }

  private String kitchenSlip(String area) {
    return "{\"kind\": \"KITCHEN\", \"documentId\": \"%s\", \"part\": \"%s\"}"
        .formatted(round, area);
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
        .formatted(item, quantity);
  }

  private static String template(String paper, int version, String... hidden) {
    return "{\"paper\": \"%s\", \"version\": %d, \"hidden\": [%s]}"
        .formatted(paper, version, quoted(Stream.of(hidden)));
  }

  private static String quoted(Stream<String> names) {
    return names.map(n -> "\"" + n + "\"").collect(Collectors.joining(","));
  }

  private UUID managerWithout(String duties) throws Exception {
    var role = UUID.randomUUID();
    ok(
        put("/api/v1/shop-roles/" + role),
        shop.owner(),
        "{\"name\": \"%s\", \"roles\": [\"MANAGER\"], \"denied\": [%s], \"active\": true}"
            .formatted(role, quoted(Stream.of(duties.split(",")))));
    var person = member("WAITER", shop.store1());
    ok(
        put("/api/v1/members/" + person + "/access"),
        shop.owner(),
        "{\"role\": \"WAITER\", \"shopRoleId\": \"%s\", \"storeIds\": [\"%s\"]}"
            .formatted(role, shop.store1()));
    return person;
  }
}
