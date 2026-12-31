package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC10 của docs/specs/ORD-1. */
class TakeawayIT extends ShopIT {
  UUID cashier;
  UUID seller;
  UUID keeper;
  UUID manager;
  UUID pho;

  @BeforeEach
  void openShift() throws Exception {
    cashier = member("CASHIER", shop.store1());
    seller = member("SELLER", shop.store1());
    keeper = member("WAREHOUSE", shop.store1());
    manager = member("MANAGER", shop.store1());
    pho = addItem("Phở", 50_000);
    var drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true, \"version\": null}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  @Test
  void resendingATakeawayMakesOneOrder() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(put(takeaway(id)), seller, wanted("Lan", 2));
    assertThat(number(made, "$.number")).isEqualTo(1);
    assertThat(number(made, "$.total")).isEqualTo(100_000);
    assertThat(JsonPath.<String>read(made, "$.label")).isEqualTo("Mang đi 1 – Lan");
    ok(put(takeaway(id)), seller, wanted("Lan", 2));
    assertThat(refusal(put(takeaway(id)), seller, wanted("Lan", 3))).isEqualTo("409 ROUND_REUSED");
    assertThat(refusal(put(takeaway(id)), seller, wanted("Hoa", 2))).isEqualTo("409 ORDER_REUSED");
    assertThat(status(put(takeaway(UUID.randomUUID())), seller, "{\"lines\": []}")).isEqualTo(400);
  }

  @Test
  void numbersRunWithoutGaps() throws Exception {
    create(1);
    // Đơn bị từ chối thì số được trả lại.
    var soldOut = addItem("Bún", 40_000);
    ok(put(inStore("/menu/items/" + soldOut + "/sold-out")), manager, "{\"soldOut\": true}");
    assertThat(
            status(
                put(takeaway(UUID.randomUUID())),
                seller,
                wanted(null, 1).replace(pho.toString(), soldOut.toString())))
        .isEqualTo(409);
    create(1);
    assertThat(numbers(read(inStore("/orders/open"), seller))).containsExactly(1, 2);

    var second = "/api/v1/stores/" + shop.store2();
    var elsewhere =
        ok(put(second + "/takeaways/" + UUID.randomUUID()), shop.owner(), wanted(null, 1));
    assertThat(number(elsewhere, "$.number")).isEqualTo(1);
  }

  @Test
  void twoPeopleSellingAtOnceGetNeighbouringNumbers() throws Exception {
    create(1);
    assertThat(
            overlap(
                "(select store_id as id from order_number) n",
                shop.store1(),
                () -> status(put(takeaway(UUID.randomUUID())), seller, wanted(null, 1)),
                () -> status(put(takeaway(UUID.randomUUID())), cashier, wanted(null, 1))))
        .containsExactly(200, 200);
    assertThat(numbers(read(inStore("/orders/open"), seller))).containsExactlyInAnyOrder(1, 2, 3);
  }

  @Test
  void nothingIsHandedOverBeforeItIsPaid() throws Exception {
    var id = create(2);
    assertThat(refusal(put(handedOver(id)), seller, null)).isEqualTo("409 NOT_FULLY_PAID");
    pay(id, 60_000);
    assertThat(refusal(put(handedOver(id)), seller, null)).isEqualTo("409 NOT_FULLY_PAID");
    assertThat(JsonPath.<String>read(view(id), "$.lines[0].status")).isEqualTo("READY");
    pay(id, 40_000);
    var done = ok(put(handedOver(id)), seller, null);
    assertThat(JsonPath.<String>read(done, "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(done, "$.lines[0].status")).isEqualTo("SERVED");
    ok(put(handedOver(id)), seller, null);
    assertThat(read(inStore("/orders/open"), seller)).isEqualTo("[]");

    var today = BusinessDay.of(Instant.now());
    assertThat(number(read(inStore("/days/" + today), manager), "$.sales.sales"))
        .isEqualTo(100_000);
  }

  @Test
  void pendingCancellationBlocksHandingOverAndAnEmptyOrderIsCancelled() throws Exception {
    var id = create(1);
    var line = JsonPath.<String>read(view(id), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        seller,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    pay(id, 50_000);
    assertThat(refusal(put(handedOver(id)), seller, null)).isEqualTo("409 CANCEL_PENDING");

    var other = create(1);
    var otherLine = JsonPath.<String>read(view(other), "$.lines[0].id");
    var second = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + otherLine + "/cancel-requests/" + second)),
        seller,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + second + "/decision")), manager, "{\"approve\": true}");
    assertThat(JsonPath.<String>read(ok(put(handedOver(other)), seller, null), "$.status"))
        .isEqualTo("CANCELLED");
  }

  @Test
  void openOrdersOfEarlierDaysStayVisible() throws Exception {
    var id = create(1);
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update sales_order set business_date = business_date - 1 where id = ?")
                .param(id)
                .update());
    var today = BusinessDay.of(Instant.now());
    assertThat(read(inStore("/orders?date=" + today), cashier)).isEqualTo("[]");
    var open = read(inStore("/orders/open"), seller);
    assertThat(numbers(open)).containsExactly(1);
    assertThat(JsonPath.<String>read(open, "$[0].kind")).isEqualTo("TAKEAWAY");
    assertThat(number(open, "$[0].due")).isEqualTo(50_000);
  }

  @Test
  void othersCannotReachTakeaways() throws Exception {
    var id = create(1);
    for (var person : List.of(keeper, member("DRIVER", shop.store1()))) {
      assertThat(status(put(takeaway(UUID.randomUUID())), person, wanted(null, 1))).isEqualTo(403);
      assertThat(status(put(handedOver(id)), person, null)).isEqualTo(403);
      assertThat(status(get(inStore("/orders/open")), person, null)).isEqualTo(403);
    }
    var today = BusinessDay.of(Instant.now());
    assertThat(status(get(inStore("/orders?date=" + today)), seller, null)).isEqualTo(403);

    var second = "/api/v1/stores/" + shop.store2();
    assertThat(status(put(second + "/takeaways/" + id + "/handed-over"), shop.owner(), null))
        .isEqualTo(404);
    assertThat(status(get(second + "/orders/open"), seller, null)).isEqualTo(404);
    shop = openShop();
    assertThat(status(put(handedOver(id)), shop.owner(), null)).isEqualTo(404);
  }

  @Test
  void listingOrdersDoesNotQueryPerOrder() throws Exception {
    create(1);
    var one = statementsFor(() -> read(inStore("/orders/open"), seller));
    for (int i = 0; i < 5; i++) {
      create(1);
    }
    assertThat(statementsFor(() -> read(inStore("/orders/open"), seller))).isEqualTo(one);
  }

  private UUID create(int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(takeaway(id)), seller, wanted(null, quantity));
    return id;
  }

  private void pay(UUID id, long amount) throws Exception {
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
  }

  private String view(UUID id) throws Exception {
    return read(inStore("/orders/" + id), seller);
  }

  private String takeaway(UUID id) {
    return inStore("/takeaways/" + id);
  }

  private String handedOver(UUID id) {
    return takeaway(id) + "/handed-over";
  }

  private String wanted(String guest, int quantity) {
    return "{%s\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
        .formatted(guest == null ? "" : "\"guest\": \"" + guest + "\", ", pho, quantity);
  }

  private static List<Integer> numbers(String list) {
    int size = JsonPath.<List<Object>>read(list, "$").size();
    return IntStream.range(0, size)
        .mapToObj(i -> JsonPath.<Integer>read(list, "$[" + i + "].number"))
        .toList();
  }
}
