package vn.omnistock.risk.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/RSK-4. */
class AuditReaderIT extends ShopIT {
  private static final String PATH = "/api/v1/audit-entries";
  private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

  /** AC1. */
  @Test
  void nothingCanBeWrittenHere() throws Exception {
    for (var write : List.of(post("/api/v1/audit-entries"), put("/api/v1/audit-entries"))) {
      assertThat(status(write, shop.owner(), "{}")).isEqualTo(405);
    }
    assertThat(status(delete("/api/v1/audit-entries"), shop.owner(), null)).isEqualTo(405);
  }

  @Test
  void aPriceChangeSaysWhoWhatAndBothPrices() throws Exception {
    var pho = addItem("Phở bò", 45_000);
    var item = "/api/v1/menu/items/" + pho;
    var category = JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.categories[0].id");
    ok(
        put(item),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Phở bò", "price": 50000, "position": 0, "active": true,
         "optionGroupIds": [], "version": 0}\
        """
            .formatted(category));
    var top = entries("").getFirst();
    assertThat(top).containsEntry("action", "MENU_ITEM_CHANGED").containsEntry("subject", "Phở bò");
    assertThat(top.get("actorName")).isEqualTo(shop.owner().toString());
    assertThat(changes(top)).containsExactly("PRICE 45000→50000");
  }

  /** AC2, AC4, AC12. */
  @Test
  void onlyTheOwnerOfThisShopReadsAndNobodyWrites() throws Exception {
    for (var role : List.of("MANAGER", "CASHIER", "WAITER", "KITCHEN", "WAREHOUSE", "DRIVER")) {
      assertThat(status(get(today()), member(role, shop.store1()), null)).as(role).isEqualTo(403);
    }
    var stranger = openShop().owner();
    assertThat(status(get(today()), stranger, null)).isEqualTo(403);
    for (var writing : List.of(post(PATH), put(PATH), delete(PATH))) {
      assertThat(status(writing, shop.owner(), "{}")).isEqualTo(405);
    }

    write(shop.owner(), "SOLD_OUT", "{\"name\": \"Riêng quán này\"}");
    var first = shop;
    shop = openShop();
    assertThat(entries("")).isEmpty();
    shop = first;
    assertThat(entries("")).hasSize(1);
  }

  /** AC6: có dòng mới ghi xen giữa. */
  @Test
  void readingInPagesLosesAndRepeatsNothing() throws Exception {
    for (int i = 0; i < 120; i++) {
      write(shop.owner(), "SOLD_OUT", "{\"name\": \"Món " + i + "\"}");
    }
    var seen = new ArrayList<Object>();
    var page = read(today(), shop.owner());
    seen.addAll(JsonPath.<List<Object>>read(page, "$.entries[*].subject"));
    assertThat(seen).hasSize(AuditReader.PAGE);
    while (JsonPath.<Object>read(page, "$.next") != null) {
      write(shop.owner(), "SOLD_OUT", "{\"name\": \"Xen giữa\"}");
      page = read(today() + "&before=" + JsonPath.read(page, "$.next"), shop.owner());
      seen.addAll(JsonPath.<List<Object>>read(page, "$.entries[*].subject"));
    }
    assertThat(seen).hasSize(120).doesNotHaveDuplicates().startsWith("Món 119").endsWith("Món 0");
  }

  /** AC7. */
  @Test
  void filtersCombineAndDaysFollowVietnamTime() throws Exception {
    var manager = member("MANAGER", shop.store1());
    write(manager, "SOLD_OUT", "{\"name\": \"A\"}");
    write(manager, "SHIFT_OPENED", "{\"openingCash\": 1000}");
    write(shop.owner(), "SOLD_OUT", "{\"name\": \"B\"}");
    assertThat(subjects("&group=MENU")).containsExactly("B", "A");
    assertThat(subjects("&group=MENU&actor=" + manager)).containsExactly("A");
    assertThat(entries("&actor=" + manager)).hasSize(2);
    assertThat(entries("&actor=" + UUID.randomUUID())).isEmpty();

    shop = openShop();
    writeAt("2026-03-09T16:59:00Z", "Trước nửa đêm");
    writeAt("2026-03-09T17:01:00Z", "Sau nửa đêm");
    assertThat(on("2026-03-09")).containsExactly("Trước nửa đêm");
    assertThat(on("2026-03-10")).containsExactly("Sau nửa đêm");
    assertThat(on("2026-03-11")).isEmpty();
  }

  /** AC8, AC9. */
  @Test
  void whatIsNotOnTheListNeverLeavesTheServer() throws Exception {
    write(shop.owner(), "BRAND_NEW_THING", "{\"name\": \"bí mật\", \"amount\": 5}");
    write(shop.owner(), "CUSTOMER_CHANGED", "{\"phone\": \"bí mật\", \"creditLimit\": 7}");
    write(UUID.randomUUID(), "TENANT_SUSPENDED", "{\"reason\": \"bí mật\"}");
    var id = UUID.randomUUID();
    write(shop.owner(), "BILL_MEMBER_CHANGED", "{\"to\": \"" + id + "\"}");
    var body = read(today(), shop.owner());
    assertThat(body).doesNotContain("bí mật").doesNotContain("BRAND_NEW").doesNotContain("" + id);
    var all = entries("");
    assertThat(all)
        .extracting(e -> e.get("action"))
        .containsExactly("BILL_MEMBER_CHANGED", "TENANT_SUSPENDED", "CUSTOMER_CHANGED", "OTHER");
    assertThat(all.get(1).get("actorName")).as("người ngoài quán").isNull();
    assertThat(changes(all.get(2))).containsExactly("CREDIT_LIMIT null→7");
    assertThat(all.get(3).get("actorName")).isNotNull();
    assertThat(changes(all.get(3))).isEmpty();
  }

  /** Giá của từng cỡ, tên người, tên cửa hàng và các cặp trước, sau. */
  @Test
  void detailsReadLikeTheScreenNotLikeTheDatabase() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    write(
        shop.owner(),
        "PRODUCT_CHANGED",
        """
        {"from": {"name": "Áo", "variants": [{"id": "1", "values": ["Đỏ", "L"], "price": 100}]},
         "to": {"name": "Áo", "variants": [{"id": "1", "values": ["Đỏ", "L"], "price": 90}]}}\
        """);
    write(
        shop.owner(),
        "SHIFT_CLOSED",
        "{\"cashier\": \"%s\", \"expected\": 100, \"counted\": 90, \"difference\": -10}"
            .formatted(cashier));
    write(
        shop.owner(),
        "DISCOUNT_APPROVED",
        """
        {"orderId": "%s", "discountBefore": 0, "discountAfter": 10, "reason": "VIP",
         "requestedBy": "%s"}\
        """
            .formatted(cashier, cashier));
    write(
        shop.owner(),
        "PRINT_TEMPLATE_CHANGED",
        """
        {"storeId": "%s", "layoutBefore": [{"type": "TEXT", "text": "STK 1"}],
         "layout": [{"type": "TEXT", "text": "STK 2"}]}\
        """
            .formatted(shop.store1()));
    write(
        shop.owner(),
        "BILL_LINES_MOVED",
        "{\"from\": \"Bàn 1\", \"to\": \"Bàn 2\", \"lines\": [{\"name\": \"Bia\", \"quantity\": 2}]}");
    write(
        shop.owner(),
        "WORKER_PAID",
        "{\"from\": \"2026-12-20\", \"to\": \"2026-12-20\", \"amount\": 5}");
    assertThat(changes(entries("").getFirst()))
        .containsExactly("PERIOD 2026-12-20→2026-12-20", "AMOUNT null→5");
    var all = entries("").subList(1, 6);
    assertThat(changes(all.get(0))).containsExactly("VALUE Bàn 1→Bàn 2", "LINES null→Bia × 2");
    assertThat(changes(all.get(1))).containsExactly("LAYOUT STK 1→STK 2");
    assertThat(all.get(1)).containsEntry("storeName", "CH");
    assertThat(changes(all.get(2)))
        .containsExactly("DISCOUNT 0→10", "REASON null→VIP", "REQUESTED_BY null→" + cashier);
    assertThat(all.get(2)).containsEntry("order", null).containsEntry("subject", null);
    assertThat(changes(all.get(3)))
        .containsExactly(
            "CASHIER null→" + cashier,
            "COUNTED null→90",
            "DIFFERENCE null→-10",
            "EXPECTED null→100");
    assertThat(changes(all.get(4))).containsExactly("PRICE[Đỏ, L] 100→90");
  }

  /** Mở được đơn từ nhật ký, kể cả khi dòng đó không ghi cửa hàng. */
  @Test
  void anEntryAboutAnOrderKnowsWhereToOpenIt() throws Exception {
    var order = UUID.randomUUID();
    var pho = addItem("Phở", 50_000);
    ok(
        put(inStore("/takeaways/" + order)),
        shop.owner(),
        "{\"guest\": \"Chị Lan\", \"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}"
            .formatted(pho));
    write(shop.owner(), "INVOICE_ASKED", "{\"orderId\": \"%s\"}".formatted(order));
    var body = read(today(), shop.owner());
    assertThat(JsonPath.<String>read(body, "$.entries[0].order.id")).isEqualTo(order.toString());
    assertThat(JsonPath.<String>read(body, "$.entries[0].order.storeId"))
        .isEqualTo(shop.store1().toString());
    assertThat(JsonPath.<String>read(body, "$.entries[0].storeName")).isEqualTo("CH");
    assertThat(body).as("tên đơn có thể là tên khách").doesNotContain("Chị Lan");
  }

  /** RSK-2 quy tắc 8: nhật ký không được chỉ ra ai đã báo tin giấu tên. */
  @Test
  void anonymousTipsLeaveNoTrace() throws Exception {
    var waiter = member("WAITER", shop.store1());
    ok(
        put(inStore("/tips/" + UUID.randomUUID())),
        waiter,
        "{\"message\": \"Có người bớt món\", \"named\": false}");
    assertThat(entries("")).isEmpty();
  }

  /** AC13. */
  @Test
  void thePeriodIsBounded() throws Exception {
    for (var bad : List.of(period(TODAY.minusDays(93), TODAY), period(TODAY, TODAY.minusDays(1)))) {
      assertThat(refusal(get(bad), shop.owner(), null)).isEqualTo("400 BAD_PERIOD");
    }
    ok(get(period(TODAY.minusDays(92), TODAY)), shop.owner(), null);
  }

  /** AC14. */
  @Test
  void aFullPageCostsNoMoreStatementsThanOneLine() throws Exception {
    write(shop.owner(), "SOLD_OUT", "{\"name\": \"A\"}");
    long one = statementsFor(() -> entries(""));
    for (int i = 0; i < 30; i++) {
      write(member("CASHIER", shop.store1()), "SOLD_OUT", "{\"name\": \"A\"}");
    }
    assertThat(statementsFor(() -> entries(""))).isEqualTo(one);
  }

  // --- thao tác dùng chung ---

  private static String period(LocalDate from, LocalDate to) {
    return PATH + "?from=" + from + "&to=" + to;
  }

  private static String today() {
    return period(TODAY.minusDays(1), TODAY);
  }

  private List<Map<String, Object>> entries(String more) throws Exception {
    return JsonPath.read(read(today() + more, shop.owner()), "$.entries");
  }

  private List<Object> subjects(String more) throws Exception {
    return entries(more).stream().map(e -> e.get("subject")).toList();
  }

  private List<Object> on(String day) throws Exception {
    var date = LocalDate.parse(day);
    return JsonPath.read(read(period(date, date), shop.owner()), "$.entries[*].subject");
  }

  @SuppressWarnings("unchecked")
  private static List<String> changes(Map<String, Object> entry) {
    return ((List<Map<String, Object>>) entry.get("changes"))
        .stream()
            .map(c ->
                c.get("field")
                    + (c.get("of") == null ? "" : "[" + c.get("of") + "]")
                    + " "
                    + c.get("from")
                    + "→"
                    + c.get("to"))
            .toList();
  }

  private void write(UUID actor, String action, String payload) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    insert into audit_log (tenant_id, actor_id, action, payload)
                    values (?, ?, ?, ?::jsonb)\
                    """)
                .params(shop.id(), actor, action, payload)
                .update());
  }

  /** Trigger tự đặt giờ, nên chỉ chủ database, tắt trigger, mới dựng được dòng của ngày cũ. */
  private void writeAt(String at, String name) {
    asAdmin()
        .sql(
            """
            with off as (select set_config('session_replication_role', 'replica', true))
            insert into audit_log
              (tenant_id, seq, occurred_at, actor_id, action, payload, prev_hash, hash)
            select ?, (select count(*) + 1 from audit_log where tenant_id = ?), ?::timestamptz, ?,
              'SOLD_OUT', jsonb_build_object('name', ?::text), '', '' from off\
            """)
        .params(shop.id(), shop.id(), at, shop.owner(), name)
        .update();
  }
}
