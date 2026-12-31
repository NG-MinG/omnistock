package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.omnistock.ShopIT;
import vn.omnistock.tenancy.TrainingSetup;

/** docs/specs/TEN-5-tap-huan. */
class TrainingIT extends ShopIT {
  private static final String TRAINING = "/api/v1/training";

  @Autowired private List<TrainingSetup> setups;

  private UUID start() throws Exception {
    var id = UUID.randomUUID();
    ok(put(TRAINING + "/" + id), shop.owner(), null);
    return id;
  }

  /** Mọi lời gọi sau đó đi vào quán {@code id}, cùng người, cùng mã cửa hàng. */
  private Shop enter(UUID id) {
    var real = shop;
    shop = new Shop(id, real.owner(), real.store1(), real.store2());
    return real;
  }

  private long rows(UUID tenant, String table) {
    return inTenant(
        tenant,
        () ->
            jdbc.sql("select count(*) from " + table + " where tenant_id = ?")
                .param(tenant)
                .query(Long.class)
                .single());
  }

  private String myShops(UUID person) throws Exception {
    return read("/api/v1/me/tenants", person);
  }

  private void setUpRealShop() throws Exception {
    var noodles = addItem("Phở", 50_000);
    ok(
        put(inStore("/tables/" + UUID.randomUUID())),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    ok(
        put(inStore("/drawers/" + UUID.randomUUID())),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put("/api/v1/loyalty/program"),
        shop.owner(),
        """
        {"enabled": true, "months": 12,
         "tiers": [{"name": "Thành viên", "minSpent": 0, "permille": 15}],
         "rates": [{"itemId": "%s", "permille": 0}],
         "boosts": [{"name": "Tết", "tenths": 20, "startsOn": "2027-01-01",
           "endsOn": "2027-01-31", "storeIds": ["%s"]}],
         "limits": {"minBill": 0, "maxPoints": null, "minUse": 1000, "maxUsePercent": 100}}\
        """
            .formatted(noodles, shop.store1()));
  }

  @Test
  void copiesTheSetupAndThePeopleButNoBusinessData() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    setUpRealShop();
    setting("KITCHEN_UNDO", 7);
    ok(put("/api/v1/reasons/CANCEL"), shop.owner(), "{\"labels\": [\"Khách về sớm\"]}");
    ok(
        put("/api/v1/customers/" + UUID.randomUUID()),
        shop.owner(),
        "{\"name\": \"Chị Hoa\", \"phone\": \"0901234567\", \"marketing\": false,"
            + " \"creditLimit\": 0, \"creditDays\": 7}");
    var id = start();
    var real = enter(id);

    for (var table :
        List.of(
            "store",
            "menu_item",
            "menu_category",
            "dining_table",
            "cash_drawer",
            "setting_value",
            "shop_reason",
            "loyalty_program",
            "loyalty_rate",
            "loyalty_boost",
            "loyalty_boost_store")) {
      assertThat(rows(id, table)).as(table).isEqualTo(rows(real.id(), table)).isPositive();
    }
    assertThat(rows(real.id(), "customer")).isEqualTo(1);
    assertThat(rows(id, "customer")).isZero();
    assertThat(read(inStore("/menu"), cashier)).contains("Phở");
    assertThat(JsonPath.<List<String>>read(myShops(cashier), "$[*].name"))
        .containsExactly("Quán", "Tập huấn: Quán");
    assertThat(JsonPath.<List<String>>read(myShops(cashier), "$[*].trainingEndsAt")).hasSize(2);
  }

  @Test
  void secretsAndStaffPhotosStayBehind() throws Exception {
    setUpRealShop();
    inTenant(
        shop.id(),
        () -> jdbc.sql("update dining_table set qr_secret = '' || repeat('a', 22) || ''").update());
    var id = start();
    assertThat(
            inTenant(
                id,
                () ->
                    jdbc.sql("select count(*) from dining_table where qr_secret is not null")
                        .query(Long.class)
                        .single()))
        .isZero();
  }

  @Test
  void aWholeShiftThereNeverReachesTheRealShop() throws Exception {
    setUpRealShop();
    var item = addItem("Trà đá", 5_000);
    var real = enter(start());
    var drawer = JsonPath.<String>read(read(inStore("/drawers"), shop.owner()), "$[0].id");
    var shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        shop.owner(),
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        shop.owner(),
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 2, \"optionIds\": []}]}".formatted(item));
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        shop.owner(),
        "{\"amount\": 10000, \"tendered\": 10000}");
    ok(put(inStore("/takeaways/" + order + "/handed-over")), shop.owner(), null);
    ok(put(inStore("/shifts/" + shift + "/count")), shop.owner(), "{\"countedCash\": 10000}");
    for (var table :
        List.of("sales_order", "order_line", "payment", "cash_shift", "order_number")) {
      assertThat(rows(shop.id(), table)).as(table).isPositive();
      assertThat(rows(real.id(), table)).as(table).isZero();
    }
    shop = real;
    assertThat(status(get(inStore("/orders/" + order)), shop.owner(), null)).isEqualTo(404);
  }

  @Test
  void onlyTheOwnerStartsAndStops() throws Exception {
    var manager = member("MANAGER", shop.store1(), shop.store2());
    var cashier = member("CASHIER", shop.store1());
    var path = TRAINING + "/" + UUID.randomUUID();
    assertThat(status(put(path), manager, null)).isEqualTo(403);
    assertThat(status(put(path), cashier, null)).isEqualTo(403);
    assertThat(status(get(TRAINING), cashier, null)).isEqualTo(403);
    var id = start();
    assertThat(read(TRAINING, manager)).contains(id.toString());
    assertThat(status(put(TRAINING + "/" + id + "/stopped"), manager, null)).isEqualTo(403);
  }

  @Test
  void anotherShopSeesNothingAndStopsNothing() throws Exception {
    var id = start();
    var mine = shop;
    shop = openShop();
    assertThat(read(TRAINING, shop.owner())).doesNotContain(id.toString());
    assertThat(refusal(put(TRAINING + "/" + id + "/stopped"), shop.owner(), null))
        .startsWith("404");
    // Mã đang là của quán khác: không ghi đè, không chép vào.
    assertThat(refusal(put(TRAINING + "/" + id), shop.owner(), null))
        .isEqualTo("409 TRAINING_CONFLICT");
    assertThat(refusal(put(TRAINING + "/" + mine.id()), shop.owner(), null))
        .isEqualTo("409 TRAINING_CONFLICT");
    var stranger = shop.owner();
    enter(id);
    assertThat(status(get("/api/v1/stores"), stranger, null)).isEqualTo(403);
  }

  @Test
  void sendingAgainMakesOneShop() throws Exception {
    var id = UUID.randomUUID();
    var first = ok(put(TRAINING + "/" + id), shop.owner(), null);
    var second = ok(put(TRAINING + "/" + id), shop.owner(), null);
    assertThat(JsonPath.<String>read(second, "$.id")).isEqualTo(JsonPath.read(first, "$.id"));
    assertThat(rows(id, "store")).isEqualTo(2);
  }

  @Test
  void startingOverClosesTheOldOne() throws Exception {
    var old = start();
    var fresh = start();
    assertThat(read(TRAINING, shop.owner())).contains(fresh.toString());
    assertThat(myShops(shop.owner())).contains(fresh.toString()).doesNotContain(old.toString());
    assertThat(refusal(put(TRAINING + "/" + old), shop.owner(), null))
        .isEqualTo("409 TRAINING_CLOSED");
    enter(old);
    assertThat(status(get("/api/v1/stores"), shop.owner(), null)).isEqualTo(403);
  }

  @Test
  void fiveTimesADayIsEnough() throws Exception {
    for (int i = 0; i < TrainingService.MAX_PER_DAY; i++) {
      start();
    }
    assertThat(refusal(put(TRAINING + "/" + UUID.randomUUID()), shop.owner(), null))
        .isEqualTo("409 TRAINING_LIMIT");
  }

  @Test
  void anExpiredOneIsClosedToEveryone() throws Exception {
    var id = start();
    inTenant(
        id,
        () ->
            jdbc.sql("update tenant set training_ends_at = now() - interval '1 second'").update());
    assertThat(read(TRAINING, shop.owner())).doesNotContain(id.toString());
    assertThat(myShops(shop.owner())).doesNotContain(id.toString());
    var real = enter(id);
    assertThat(status(get("/api/v1/stores"), shop.owner(), null)).isEqualTo(403);
    shop = real;
    start(); // quán hết hạn không chặn quán mới
  }

  @Test
  void leavingTheRealShopMeansLeavingTraining() throws Exception {
    var waiter = member("WAITER", shop.store1());
    var id = start();
    var real = enter(id);
    ok(get("/api/v1/stores"), waiter, null);
    shop = real;
    ok(post("/api/v1/members/" + waiter + "/disable"), shop.owner(), null);
    assertThat(myShops(waiter)).doesNotContain(id.toString());
    enter(id);
    assertThat(status(get("/api/v1/stores"), waiter, null)).isEqualTo(403);
  }

  @Test
  void theRealShopsPlanAndSuspensionStillCount() throws Exception {
    var id = start();
    var real = shop.id();
    inTenant(
        real,
        () ->
            jdbc.sql("update tenant set plan_name = 'Quán', plan_ends_on = current_date - 60")
                .update());
    enter(id);
    ok(get("/api/v1/stores"), shop.owner(), null);
    assertThat(
            refusal(
                put(inStore("/drawers/" + UUID.randomUUID())),
                shop.owner(),
                "{\"name\": \"Quầy\", \"active\": true}"))
        .isEqualTo("403 PLAN_EXPIRED");
    inTenant(real, () -> jdbc.sql("update tenant set status = 'SUSPENDED'").update());
    assertThat(status(get("/api/v1/stores"), shop.owner(), null)).isEqualTo(403);
  }

  @Test
  void trainingDoesNotBreedOrHire() throws Exception {
    enter(start());
    assertThat(refusal(put(TRAINING + "/" + UUID.randomUUID()), shop.owner(), null))
        .isEqualTo("409 TRAINING_SHOP");
    assertThat(
            refusal(
                post("/api/v1/invitations"),
                shop.owner(),
                "{\"email\": \"moi@x.vn\", \"role\": \"CASHIER\", \"storeIds\": [\""
                    + shop.store1()
                    + "\"]}"))
        .isEqualTo("409 TRAINING_SHOP");
    assertThat(
            refusal(
                post("/api/v1/invitations/" + UUID.randomUUID() + "/renewal"), shop.owner(), null))
        .isEqualTo("409 TRAINING_SHOP");
  }

  @Test
  void omnistockDoesNotCountItAsAShop() throws Exception {
    var id = start();
    var found =
        mvc.perform(get("/api/v1/platform/tenants").param("q", "").with(operator()))
            .andReturn()
            .getResponse();
    assertThat(found.getContentAsString()).doesNotContain(id.toString());
    var suspended =
        mvc.perform(
                put("/api/v1/platform/tenants/" + id + "/suspension")
                    .with(operator())
                    .contentType("application/json")
                    .content("{\"suspended\": true, \"reason\": \"thử\"}"))
            .andReturn()
            .getResponse();
    assertThat(suspended.getStatus()).isEqualTo(404);
  }

  @Test
  void bothLogsTellWhoStartedAndStopped() throws Exception {
    var id = start();
    ok(put(TRAINING + "/" + id + "/stopped"), shop.owner(), null);
    ok(put(TRAINING + "/" + id + "/stopped"), shop.owner(), null);
    for (var tenant : List.of(id, shop.id())) {
      assertThat(
              inTenant(
                  tenant,
                  () ->
                      jdbc.sql(
                              "select action from audit_log where tenant_id = ?"
                                  + " and action like 'TRAINING%' order by seq")
                          .param(tenant)
                          .query(String.class)
                          .list()))
          .containsExactly("TRAINING_STARTED", "TRAINING_STOPPED");
    }
  }

  @Test
  void twoOwnersAtOnceMakeOneShop() throws Exception {
    // Giữ chỗ bằng một quán chưa commit, nên cả hai chắc chắn cùng chờ ở chỉ mục duy nhất.
    var holder = UUID.randomUUID();
    var real = shop.id();
    List<Integer> statuses;
    try (var pool = Executors.newFixedThreadPool(2)) {
      var running =
          inTenant(
              holder,
              () -> {
                jdbc.sql(
                        "insert into tenant (id, name, tax_code, training_of, training_ends_at)"
                            + " values (?, 'Giữ chỗ', '0', ?, now() + interval '1 day')")
                    .params(holder, real)
                    .update();
                Callable<Integer> begin =
                    () -> status(put(TRAINING + "/" + UUID.randomUUID()), shop.owner(), null);
                var started = List.of(pool.submit(begin), pool.submit(begin));
                awaitBlockedSessions(2);
                jdbc.sql("update tenant set status = 'SUSPENDED' where id = ?")
                    .param(holder)
                    .update();
                return started;
              });
      statuses = List.of(running.get(0).get(), running.get(1).get());
    }
    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            "select count(*) from tenant where training_of = ?"
                                + " and status = 'ACTIVE'")
                        .param(shop.id())
                        .query(Long.class)
                        .single()))
        .isEqualTo(1);
  }

  /** Thêm bảng mới thì phải quyết: chép sang quán tập huấn, hay ghi vào đây vì sao không. */
  @Test
  void everyTableIsEitherCopiedOrLeftBehindOnPurpose() {
    var copied =
        setups.stream()
            .flatMap(s -> s.tables().stream())
            .map(TrainingSetup.Table::name)
            .collect(Collectors.toSet());
    var known =
        Set.of(
            // Của đại lý, quán không có dòng nào.
            "shop_template",
            "partner_note",
            // Khách, nhà cung cấp, đối tác.
            "customer",
            "customer_consent",
            "customer_entry",
            "supplier",
            "supplier_bill",
            "supplier_bill_line",
            "supplier_entry",
            "bill_member",
            "point_entry",
            "point_entry_line",
            "worker_payment",
            "table_booking",
            "appointment",
            "appointment_service",
            // Đơn, tiền, ca.
            "print_log",
            "invoice_request",
            "invoice_record",
            "invoice_code",
            "sales_quote",
            "sales_quote_line",
            "sales_quote_number",
            "sales_order",
            "channel_import",
            "order_line",
            "order_line_option",
            "order_event",
            "order_round",
            "order_number",
            "order_discount",
            "order_return",
            "order_return_line",
            "bill_move",
            "bill_report",
            "cancel_request",
            "payment",
            "refund",
            "sales_refund",
            "cash_shift",
            "cash_movement",
            "channel_entry",
            "channel_payout",
            "deposit",
            "deposit_entry",
            "warranty",
            "table_session",
            "table_call",
            "guest_round",
            "order_buffet",
            "buffet_extension",
            "web_order",
            "voucher",
            "voucher_category",
            "voucher_item",
            "voucher_store",
            "voucher_use",
            // Sổ kho: quán tập huấn bắt đầu từ kho trống.
            "stock_batch",
            "stock_document",
            "stock_document_line",
            "stock_entry",
            "stock_hold",
            "stock_level",
            "stock_transfer",
            "stock_transfer_line",
            "stock_transfer_receipt",
            "purchase_order",
            "purchase_order_line",
            // Nhật ký, cảnh báo, lịch sử.
            "audit_log",
            "risk_alert",
            "menu_price_change",
            "tenant_milestone",
            "config_version",
            "config_copy",
            // Gói cước, đại lý, lời mời.
            "plan_term",
            "commission",
            "partner_payout",
            "partner_payout_line",
            "support_grant",
            "support_view",
            "invitation",
            "invitation_store",
            "table_clock",
            // Mức nhắc theo doanh thu thật.
            "revenue_mark",
            // Số lượt hỏi bản đồ trong ngày của cửa hàng thật.
            "map_usage",
            // Có mã bí mật của trang đặt hàng thật.
            "web_shop");
    var tables =
        jdbc.sql(
                """
                select c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid
                where c.relkind = 'r' and a.attname = 'tenant_id'
                  and c.relnamespace = 'public'::regnamespace\
                """)
            .query(String.class)
            .list();
    assertThat(tables)
        .allSatisfy(t -> assertThat(copied.contains(t) || known.contains(t)).as(t).isTrue());
    assertThat(copied).doesNotContainAnyElementsOf(known);
  }
}
