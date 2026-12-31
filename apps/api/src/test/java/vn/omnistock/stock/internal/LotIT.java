package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/INV-12. */
class LotIT extends ShopIT {
  static final String JUNE = "2027-06-01";
  static final String JULY = "2027-07-01";

  UUID category;
  UUID keeper;
  UUID manager;
  UUID cream;

  @BeforeEach
  void creamWithExpiry() throws Exception {
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Mỹ phẩm\", \"position\": 0, \"active\": true}");
    keeper = member("WAREHOUSE", shop.store1());
    manager = member("MANAGER", shop.store1());
    cream = stockItem("Kem chống nắng");
  }

  /** AC1. */
  @Test
  void theLotIsKeptTidyAndIsPartOfTheReceipt() throws Exception {
    var path = store(shop.store1()) + "/stock-documents/" + UUID.randomUUID();
    ok(put(path), keeper, receipt(line(cream, 10, JUNE, " ab  12 "), null));
    ok(put(path), keeper, receipt(line(cream, 10, JUNE, "AB 12"), null));
    var seen = read(store(shop.store1()) + "/stock-batches", keeper);
    assertThat(JsonPath.<List<String>>read(seen, "$[*].lot")).containsExactly("AB 12");
    assertThat(refusal(put(path), keeper, receipt(line(cream, 10, JUNE, "AB 13"), null)))
        .isEqualTo("409 DOCUMENT_REUSED");
  }

  /** AC11. */
  @Test
  void twoLotsOfOneItemArriveOnOneReceiptButCountAndCostAsOne() throws Exception {
    var supplier = supplier("Hoa Mai");
    var order = UUID.randomUUID();
    ok(
        put(store(shop.store1()) + "/purchase-orders/" + order),
        manager,
        """
        {"supplierId": "%s", "lines": [{"stockItemId": "%s", "quantity": 30, "amount": 600000}]}\
        """
            .formatted(supplier, cream));
    var id = UUID.randomUUID();
    var path = store(shop.store1()) + "/stock-documents/" + id;
    var body =
        """
        {"kind": "RECEIPT", "supplierId": "%s", "purchaseOrderId": "%s", "lines": [%s, %s]}\
        """
            .formatted(
                supplier, order, line(cream, 10, JUNE, "AB 1"), line(cream, 20, JULY, "AB 2"));
    ok(put(path), keeper, body);
    ok(put(path), keeper, body);

    var batches = read(store(shop.store1()) + "/stock-batches", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(batches, "$[?(@.lot=='AB 1')].left"))
        .containsExactly(10);
    assertThat(JsonPath.<List<Integer>>read(batches, "$[?(@.lot=='AB 2')].left"))
        .containsExactly(20);
    var card = read(store(shop.store1()) + "/stock/" + cream + "/card", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(card, "$.entries[*].quantity")).containsExactly(30);
    var slip = read(store(shop.store1()) + "/stock-documents", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(slip, "$[0].lines[*].quantity")).containsExactly(30);
    assertThat(JsonPath.<List<Integer>>read(slip, "$[0].lines[*].orderedQuantity"))
        .containsExactly(30);
    assertThat(JsonPath.<List<Integer>>read(slip, "$[0].lines[*].expectedAmount"))
        .containsExactly(600_000);

    var first = bill(id, supplier, 600_000, null);
    assertThat(unitCost()).isEqualTo(20_000_000);
    bill(id, supplier, 900_000, first);
    assertThat(unitCost()).isEqualTo(30_000_000);
    var debts = read(store(shop.store1()) + "/suppliers", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(debts, "$[*].debt")).containsExactly(900_000);
  }

  private UUID bill(UUID document, UUID supplier, long amount, UUID replaces) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(store(shop.store1()) + "/stock-documents/" + document + "/bills/" + id),
        manager,
        """
        {"supplierId": "%s", "replaces": %s, "lines": [{"stockItemId": "%s", "amount": %d}]}\
        """
            .formatted(supplier, quoted(replaces), cream, amount));
    return id;
  }

  private long unitCost() throws Exception {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select unit_cost from stock_level where stock_item_id = :id")
                .param("id", cream)
                .query(Long.class)
                .single());
  }

  /** AC12. */
  @Test
  void theSameLotTwiceIsRefusedAndOnlyReceiptsSplit() throws Exception {
    var twice = line(cream, 1, JUNE, "ab 1") + ", " + line(cream, 2, JUNE, "AB  1");
    assertThat(refusal(put(document()), keeper, receipt(twice, null)))
        .isEqualTo("400 VALIDATION_FAILED");
    var counted = "{\"kind\": \"COUNT\", \"lines\": [%s, %s]}";
    assertThat(
            refusal(
                put(document()),
                keeper,
                counted.formatted(line(cream, 1, null, null), line(cream, 2, null, null))))
        .isEqualTo("400 VALIDATION_FAILED");
    receive(line(cream, 1, JUNE, null), null);
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            """
                            insert into stock_document_line
                              (tenant_id, document_id, position, stock_item_id, quantity, expires_on)
                            select tenant_id, document_id, 9, stock_item_id, 5, expires_on
                            from stock_document_line\
                            """)
                        .update()))
        .hasMessageContaining("stock_document_line_once");
  }

  /** AC2. */
  @Test
  void aLotNeedsADateAndAPlausibleLength() throws Exception {
    for (var bad : List.of(line(cream, 1, null, "AB12"), line(cream, 1, JUNE, "A".repeat(41)))) {
      assertThat(refusal(put(document()), keeper, receipt(bad, null)))
          .isEqualTo("400 VALIDATION_FAILED");
    }
    ok(put(document()), keeper, receipt(line(cream, 1, null, "  "), null));
    ok(put(document()), keeper, receipt(line(cream, 1, JUNE, "  "), null));
    var seen = read(store(shop.store1()) + "/stock-batches", keeper);
    assertThat(JsonPath.<List<String>>read(seen, "$[*].lot")).containsOnlyNulls();
  }

  /** AC3, AC4, AC5. */
  @Test
  void aRecallFindsEveryStoreTheLotEverReached() throws Exception {
    var supplier = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + supplier),
        shop.owner(),
        "{\"name\": \"Hoa Mai\", \"active\": true}");
    receive(line(cream, 10, JUNE, "AB 12"), supplier);
    receive(line(cream, 20, JULY, "CD 9"), supplier);
    move(cream, 4, JUNE, "ab 12");
    var gone = stockItem("Sữa rửa mặt");
    receive(line(gone, 3, JUNE, "XB 1"), null);
    ok(
        put(document()),
        shop.owner(),
        """
        {"kind": "ISSUE", "reason": "INTERNAL_USE",
         "lines": [{"stockItemId": "%s", "quantity": 3}]}\
        """
            .formatted(gone));
    var noted = store(shop.store1()) + "/stock-batches/" + UUID.randomUUID();
    ok(put(noted), keeper, line(cream, 2, JULY, "ab 1"));
    ok(put(noted + "/removal"), manager, null);

    var found = lots("b 1", shop.owner());
    assertThat(
            JsonPath.<List<Map<String, Object>>>read(found, "$").stream()
                .map(l ->
                    "%s %s %s/%s %s %s"
                        .formatted(
                            l.get("lot"),
                            l.get("source"),
                            l.get("left"),
                            l.get("quantity"),
                            l.get("from"),
                            l.get("removed"))))
        .containsExactlyInAnyOrder(
            "AB 12 RECEIVED 6/10 Hoa Mai false",
            "AB 12 TRANSFERRED 4/4 " + storeName(shop.store1()) + " false",
            "XB 1 RECEIVED 0/3 null false",
            "AB 1 NOTED 0/2 null true");
    var listed = read(store(shop.store1()) + "/stock-batches", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(listed, "$[?(@.lot=='AB 12')].left"))
        .containsExactly(6);
  }

  /** AC6. */
  @Test
  void onlyThoseWhoMaySeeNumbersSearchAndOnlyInTheirStores() throws Exception {
    receive(line(cream, 10, JUNE, "AB12"), null);
    move(cream, 4, JUNE, "AB12");
    assertThat(JsonPath.<List<String>>read(lots("AB12", manager), "$[*].storeId"))
        .containsExactly(shop.store1().toString());
    for (var role : List.of("WAREHOUSE", "KITCHEN", "CASHIER")) {
      assertThat(status(search("AB12"), member(role, shop.store1()), null)).isEqualTo(403);
    }
    for (var short_ : List.of("A", " A ", "")) {
      assertThat(status(search(short_), shop.owner(), null)).as(short_).isEqualTo(400);
    }
    for (var wildcard : List.of("%%", "__", "A%")) {
      assertThat(JsonPath.<List<?>>read(lots(wildcard, shop.owner()), "$")).isEmpty();
    }
    var mine = shop;
    shop = openShop();
    assertThat(JsonPath.<List<?>>read(lots("AB12", shop.owner()), "$")).isEmpty();
    shop = mine;
  }

  /** AC7, AC8. */
  @Test
  void boxesAndBlistersOfTheSamePillAreBothOffered() throws Exception {
    var pill = goods(UUID.randomUUID(), "Viên C", "viên", null, true, null);
    var blister = goods(UUID.randomUUID(), "Vỉ C", "vỉ", pack(pill, 10), true, null);
    var box = goods(UUID.randomUUID(), "Hộp C", "hộp", pack(pill, 100), true, null);
    assertThat(packsOf(pill)).containsExactly("hộp 100", "vỉ 10");

    receive(line(pill, 234, null, null), null);
    var order = inStore("/counter-sales/" + UUID.randomUUID());
    ok(
        put(order),
        shop.owner(),
        """
        {"lines": [{"itemId": "%s", "quantity": 1, "optionIds": []},
          {"itemId": "%s", "quantity": 2, "optionIds": []}]}\
        """
            .formatted(box, blister));
    var stock = read(inStore("/stock"), manager);
    assertThat(JsonPath.<List<Integer>>read(stock, "$[?(@.id=='" + pill + "')].onHand"))
        .containsExactly(114);

    ok(
        put("/api/v1/recipes/" + blister),
        shop.owner(),
        """
        {"target": "ITEM", "version": 0,
         "lines": [{"stockItemId": "%s", "quantity": 12}]}\
        """
            .formatted(pill));
    goods(box, "Hộp C", "hộp", pack(pill, 100), false, 0);
    assertThat(packsOf(pill)).containsExactly("vỉ 12");
  }

  /** AC9. */
  @Test
  void theCostOfLookingDoesNotGrowWithTheRows() throws Exception {
    receive(line(cream, 10, JUNE, "AB12"), supplier("A"));
    var pill = goods(UUID.randomUUID(), "Viên C", "viên", null, true, null);
    goods(UUID.randomUUID(), "Vỉ C", "vỉ", pack(pill, 10), true, null);
    long search = statementsFor(() -> lots("AB12", shop.owner()));
    long stock = statementsFor(() -> read(inStore("/stock"), shop.owner()));
    for (int i = 0; i < 5; i++) {
      receive(line(stockItem("Hàng " + i), 10, JUNE, "AB12" + i), supplier("B" + i));
      var other = goods(UUID.randomUUID(), "Viên " + i, "viên", null, true, null);
      goods(UUID.randomUUID(), "Vỉ " + i, "vỉ", pack(other, 10), true, null);
    }
    assertThat(statementsFor(() -> lots("AB12", shop.owner()))).isEqualTo(search);
    assertThat(statementsFor(() -> read(inStore("/stock"), shop.owner()))).isEqualTo(stock);
  }

  /** AC10. */
  @Test
  void theDatabaseKeepsTheLotAsWritten() throws Exception {
    receive(line(cream, 10, JUNE, "AB12"), null);
    for (var table : List.of("stock_batch", "stock_document_line")) {
      assertThatThrownBy(() ->
              inTenant(shop.id(), () -> jdbc.sql("update " + table + " set lot = 'X'").update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  private List<String> packsOf(UUID item) throws Exception {
    return JsonPath.<List<Map<String, Object>>>read(
            read(inStore("/stock"), keeper), "$[?(@.id=='" + item + "')].packs[*]")
        .stream()
        .map(p -> p.get("unit") + " " + p.get("size"))
        .toList();
  }

  private static String pack(UUID item, int size) {
    return "{\"itemId\": \"%s\", \"size\": %d}".formatted(item, size);
  }

  private UUID goods(
      UUID id, String name, String unit, String pack, boolean active, Integer version)
      throws Exception {
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": 5000, "position": 0, "active": %s,
         "optionGroupIds": [], "version": %s,
         "goods": {"unit": "%s", "barcodes": [], "pack": %s}}\
        """
            .formatted(category, name, active, version, unit, pack));
    return id;
  }

  private String lots(String lot, UUID person) throws Exception {
    return ok(search(lot), person, null);
  }

  private static MockHttpServletRequestBuilder search(String lot) {
    return get("/api/v1/stock-lots").queryParam("lot", lot);
  }

  private String storeName(UUID id) throws Exception {
    return JsonPath.<List<String>>read(
            read("/api/v1/stores", shop.owner()), "$[?(@.id=='" + id + "')].name")
        .getFirst();
  }

  private UUID supplier(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"active\": true}".formatted(name));
    return id;
  }

  private void move(UUID item, int quantity, String expiresOn, String lot) throws Exception {
    var transfer = "/stock-transfers/" + UUID.randomUUID();
    ok(
        put(store(shop.store1()) + transfer),
        keeper,
        "{\"toStoreId\": \"%s\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": %d}]}"
            .formatted(shop.store2(), item, quantity));
    ok(
        put(store(shop.store2()) + transfer + "/receipt"),
        member("WAREHOUSE", shop.store2()),
        "{\"lines\": [%s]}".formatted(line(item, quantity, expiresOn, lot)));
  }

  private void receive(String line, UUID supplier) throws Exception {
    ok(put(document()), keeper, receipt(line, supplier));
  }

  private String document() {
    return store(shop.store1()) + "/stock-documents/" + UUID.randomUUID();
  }

  private static String store(UUID id) {
    return "/api/v1/stores/" + id;
  }

  private static String receipt(String line, UUID supplier) {
    return "{\"kind\": \"RECEIPT\", \"supplierId\": %s, \"lines\": [%s]}"
        .formatted(quoted(supplier), line);
  }

  private static String line(UUID item, long quantity, String expiresOn, String lot) {
    return "{\"stockItemId\": \"%s\", \"quantity\": %d, \"expiresOn\": %s, \"lot\": %s}"
        .formatted(item, quantity, quoted(expiresOn), quoted(lot));
  }

  private static String quoted(Object value) {
    return value == null ? "null" : "\"" + value + "\"";
  }

  private UUID stockItem(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        """
        {"name": "%s", "unit": "tuýp", "lowAt": 0, "active": true, "tracksExpiry": true}\
        """
            .formatted(name));
    return id;
  }
}
