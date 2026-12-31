package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/TEN-11-vai-tro-rieng. */
class ShopRoleIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  @Test
  void aCashierWhoAlsoKeepsStockDoesBothButManagesNothing() throws Exception {
    var person = holder(role("Thu ngân kiêm kho", "CASHIER,WAREHOUSE", ""));
    openShift(person);
    assertThat(JsonPath.<List<Object>>read(read(inStore("/stock"), person), "$")).isEmpty();
    ok(put("/api/v1/stock-items/" + UUID.randomUUID()), shop.owner(), stockItem());
    var stock = read(inStore("/stock"), person);
    assertThat(JsonPath.<Object>read(stock, "$[0].onHand")).as("đếm kho mù").isNull();
    for (var path :
        List.of(
            "/api/v1/members",
            "/api/v1/shop-roles",
            inStore("/stock-approvals"),
            inStore("/sales-report?" + period()),
            inStore("/stock-losses?" + period()))) {
      assertThat(status(get(path), person, null)).as(path).isEqualTo(403);
    }
  }

  @Test
  void holdingTwoJobsNeverMeansApprovingYourself() throws Exception {
    var both = holder(role("Phục vụ kiêm bếp", "WAITER,KITCHEN", ""));
    var lines = twoLines(both);
    var own = askCancel(both, lines.getFirst());
    assertThat(refusal(put(decision(own)), both, APPROVE)).isEqualTo("409 OWN_REQUEST");
    ok(put(decision(own)), member("KITCHEN", shop.store1()), APPROVE);

    var others = askCancel(member("WAITER", shop.store1()), lines.getLast());
    ok(
        put(inStore("/order-lines/" + lines.getLast() + "/status")),
        both,
        "{\"status\": \"PREPARING\"}");
    assertThat(refusal(put(decision(others)), both, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
  }

  /** Cùng một lời gọi: vai trò còn quyền thì không bị 403, bớt đúng quyền đó thì 403. */
  @ParameterizedTest
  @CsvSource({
    "CASHIER, DISCOUNT",
    "CASHIER, RETURN",
    "CASHIER, CREDIT",
    "CASHIER, CASH_MOVE",
    "MANAGER, DISCOUNT",
    "MANAGER, MENU",
    "MANAGER, STORE_PRICE",
    "MANAGER, REPORTS",
    "MANAGER, STAFF"
  })
  void aRightTakenAwayClosesExactlyItsOwnDoors(String job, String right) throws Exception {
    var full = member(job, shop.store1(), shop.store2());
    var less = holder(role("Bớt quyền", job, right), shop.store1(), shop.store2());
    for (var door : doors(right)) {
      assertThat(knock(door, full)).as("đủ quyền: " + door).isNotEqualTo(403);
      assertThat(knock(door, less)).as("đã bớt: " + door).isEqualTo(403);
    }
    for (var other : List.of("DISCOUNT", "RETURN", "CREDIT", "CASH_MOVE")) {
      if (!other.equals(right)) {
        assertThat(knock(doors(other).getFirst(), less)).as(other).isNotEqualTo(403);
      }
    }
  }

  @Test
  void aManagerWithoutDiscountsStillDecidesForOthers() throws Exception {
    var manager = holder(role("Quản lý ca", "MANAGER", "DISCOUNT"));
    assertThat(status(get(inStore("/discounts")), manager, null)).isEqualTo(200);
    var decide = put(inStore("/discounts/" + UUID.randomUUID() + "/decision"));
    assertThat(status(decide, manager, APPROVE)).isEqualTo(404);
  }

  @Test
  void changingTheRoleChangesEveryHolderAtOnce() throws Exception {
    var id = role("Linh động", "KITCHEN", "");
    var person = holder(id);
    assertThat(status(get(inStore("/web-orders/deliverers")), person, null)).isEqualTo(403);
    var body = json("Linh động", "KITCHEN,CASHIER", "CREDIT,MENU", true, 0);
    var saved = ok(put(path(id)), shop.owner(), body);
    assertThat(JsonPath.<List<String>>read(saved, "$.roles")).containsExactly("CASHIER", "KITCHEN");
    assertThat(JsonPath.<List<String>>read(saved, "$.denied"))
        .as("quyền mà việc gốc không có thì bỏ")
        .containsExactly("CREDIT");
    assertThat(number(saved, "$.people")).isEqualTo(1);
    openShift(person);
    assertThat(stored("select role from membership where user_id = '" + person + "'"))
        .containsExactly("CASHIER");

    ok(put(path(id)), shop.owner(), body); // gửi lại
    assertThat(stored("select action from audit_log where action = 'SHOP_ROLE_CHANGED'"))
        .hasSize(1);
    var stale = json("Tên khác", "KITCHEN", "", true, 0);
    assertThat(refusal(put(path(id)), shop.owner(), stale)).isEqualTo("409 EDIT_CONFLICT");
  }

  @Test
  void onlyTheOwnerDefinesRolesAndManagersHandOutTheLesserOnes() throws Exception {
    var staff = role("Phụ quầy", "CASHIER,WAITER", "DISCOUNT");
    var lead = role("Quản lý ca", "MANAGER", "REPORTS");
    var manager = member("MANAGER", shop.store1());
    var target = member("KITCHEN", shop.store1());
    assertThat(JsonPath.<List<String>>read(read("/api/v1/shop-roles", manager), "$[*].name"))
        .containsExactly("Phụ quầy", "Quản lý ca");
    var mine = json("Của tôi", "CASHIER", "", true, null);
    assertThat(status(put(path(UUID.randomUUID())), manager, mine)).isEqualTo(403);
    assertThat(give(manager, target, lead)).isEqualTo(403);
    assertThat(give(manager, target, staff)).isEqualTo(204);
    assertThat(give(manager, manager, staff)).isEqualTo(404);
    var noStaff = holder(role("Không nhân sự", "MANAGER", "STAFF"));
    assertThat(give(noStaff, target, staff)).isEqualTo(404);
    assertThat(give(shop.owner(), target, lead)).isEqualTo(204);
    assertThat(give(manager, target, staff)).as("giờ đã ngang mình").isEqualTo(404);
  }

  @Test
  void anotherShopsRoleDoesNotExistHere() throws Exception {
    var here = shop;
    var foreign = role("Chung tên", "CASHIER", "");
    shop = openShop();
    role("Chung tên", "CASHIER", "");
    var person = member("CASHIER", shop.store1());
    assertThat(give(shop.owner(), person, foreign)).isEqualTo(404);
    assertThat(status(post("/api/v1/invitations"), shop.owner(), invite("a@x.vn", foreign)))
        .isEqualTo(404);
    assertThat(read("/api/v1/shop-roles", shop.owner())).doesNotContain(foreign.toString());
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql("update membership set shop_role_id = ? where user_id = ?")
                        .params(foreign, person)
                        .update()))
        .hasStackTraceContaining("foreign key");
    shop = here;
  }

  @Test
  void aRoleMustMakeSense() throws Exception {
    for (var bad : List.of("MANAGER,CASHIER", "OWNER", "OWNER,CASHIER", "")) {
      var body = json("X", bad, "", true, null);
      assertThat(status(put(path(UUID.randomUUID())), shop.owner(), body)).as(bad).isEqualTo(400);
    }
    var blank = json("  ", "CASHIER", "", true, null);
    assertThat(status(put(path(UUID.randomUUID())), shop.owner(), blank)).isEqualTo(400);
    role("Phụ quầy", "CASHIER", "");
    var same = json("PHỤ  QUẦY", "WAITER", "", true, null);
    assertThat(refusal(put(path(UUID.randomUUID())), shop.owner(), same))
        .isEqualTo("409 ROLE_NAME_TAKEN");
  }

  @Test
  void aRoleInUseCannotBeRetired() throws Exception {
    var held = role("Đang giữ", "CASHIER", "");
    holder(held);
    var off = json("Đang giữ", "CASHIER", "", false, 0);
    assertThat(refusal(put(path(held)), shop.owner(), off)).isEqualTo("409 ROLE_IN_USE");

    var promised = role("Đang mời", "CASHIER", "");
    ok(post("/api/v1/invitations"), shop.owner(), invite("cho@x.vn", promised));
    var retire = json("Đang mời", "CASHIER", "", false, 0);
    assertThat(refusal(put(path(promised)), shop.owner(), retire)).isEqualTo("409 ROLE_IN_USE");

    var free = role("Bỏ", "CASHIER", "");
    ok(put(path(free)), shop.owner(), json("Bỏ", "CASHIER", "", false, 0));
    assertThat(give(shop.owner(), member("WAITER", shop.store1()), free)).isEqualTo(404);
    role("Bỏ", "WAITER", ""); // tên của vai trò đã ngừng dùng lại được
  }

  @Test
  void anInvitationGivesTheRoleAsItIsWhenAccepted() throws Exception {
    var id = role("Phụ quầy", "WAITER", "");
    var person = UUID.randomUUID();
    var sent = ok(post("/api/v1/invitations"), shop.owner(), invite(person + "@x.vn", id));
    ok(put(path(id)), shop.owner(), json("Phụ quầy", "CASHIER,WAITER", "CREDIT", true, 0));
    var code = JsonPath.<String>read(sent, "$.code");
    ok(post("/api/v1/invitations/accept"), person, "{\"code\": \"" + code + "\"}");

    var mine = read("/api/v1/me/tenants", person);
    assertThat(JsonPath.<String>read(mine, "$[0].role")).isEqualTo("CASHIER");
    assertThat(JsonPath.<String>read(mine, "$[0].roleName")).isEqualTo("Phụ quầy");
    assertThat(JsonPath.<List<String>>read(mine, "$[0].roles")).containsOnly("CASHIER", "WAITER");
    assertThat(JsonPath.<List<String>>read(mine, "$[0].denied")).containsExactly("CREDIT");
    var plain = read("/api/v1/me/tenants", member("CASHIER", shop.store1()));
    assertThat(JsonPath.<Object>read(plain, "$[0].roleName")).isNull();
    assertThat(JsonPath.<List<String>>read(plain, "$[0].roles")).containsExactly("CASHIER");
  }

  @Test
  void editingARoleWhileItIsBeingGivenLeavesNobodyBehind() throws Exception {
    var id = role("Đổi việc", "KITCHEN", "");
    var person = member("WAITER", shop.store1());
    var edited = json("Đổi việc", "CASHIER", "", true, 0);
    assertThat(
            overlap(
                "shop_role",
                id,
                () -> status(put(path(id)), shop.owner(), edited),
                () -> give(shop.owner(), person, id)))
        .containsExactly(200, 204);
    assertThat(stored("select role from membership where user_id = '" + person + "'"))
        .containsExactly("CASHIER");
  }

  @Test
  void aCookWhoAlsoDeliversIsListedAsADeliverer() throws Exception {
    var person = holder(role("Bếp kiêm giao", "KITCHEN,DRIVER", ""));
    var cashier = member("CASHIER", shop.store1());
    var listed = read(inStore("/web-orders/deliverers"), cashier);
    assertThat(JsonPath.<List<String>>read(listed, "$[*].userId")).contains(person.toString());
    assertThat(status(get(inStore("/web-orders")), person, null)).isEqualTo(200);
    assertThat(status(get(inStore("/web-orders/deliverers")), person, null)).isEqualTo(403);
  }

  @Test
  void theListDoesNotAskOncePerRole() throws Exception {
    holder(role("Một", "CASHIER", ""));
    long one = statementsFor(() -> read("/api/v1/shop-roles", shop.owner()));
    for (int i = 0; i < 4; i++) {
      holder(role("Vai " + i, "WAITER", ""));
    }
    assertThat(statementsFor(() -> read("/api/v1/shop-roles", shop.owner()))).isEqualTo(one);
  }

  @Test
  void turningOffAlsoTurnsOffWhatDependsOnIt() throws Exception {
    var id = UUID.randomUUID();
    var saved =
        ok(put(path(id)), shop.owner(), json("Không cầm tiền", "CASHIER", "SHIFT", true, null));
    assertThat(JsonPath.<List<String>>read(saved, "$.denied"))
        .containsExactlyInAnyOrder(
            "SHIFT", "COUNTER", "RETURN", "CASH_MOVE", "CREDIT", "DEBT", "DEPOSIT");
    var orders = json("Không gọi món", "WAITER", "ORDER", true, null);
    assertThat(
            JsonPath.<List<String>>read(
                ok(put(path(UUID.randomUUID())), shop.owner(), orders), "$.denied"))
        .as("phục vụ vốn không bán tại quầy nên không ghi thêm")
        .containsExactly("ORDER");
  }

  @Test
  void aManagerWithoutApprovalsLeavesThemToTheOwner() throws Exception {
    var manager = holder(role("Quản lý sàn", "MANAGER", "CANCEL_DECIDE"));
    var waiter = member("WAITER", shop.store1());
    var request = askCancel(waiter, twoLines(waiter).getFirst());
    assertThat(status(get(inStore("/cancel-requests")), manager, null)).isEqualTo(403);
    assertThat(status(put(decision(request)), manager, APPROVE)).isEqualTo(403);
    ok(put(decision(request)), shop.owner(), APPROVE);
  }

  @Test
  void aRoleKeepsAtLeastOneDutyAndOnlyKnownRights() throws Exception {
    var nothing = json("Ngồi chơi", "DRIVER", "DELIVERED", true, null);
    assertThat(refusal(put(path(UUID.randomUUID())), shop.owner(), nothing))
        .isEqualTo("400 INVALID_ROLE");
    var unknown = json("Lạ", "CASHIER", "BAY_MAU", true, null);
    assertThat(status(put(path(UUID.randomUUID())), shop.owner(), unknown)).isEqualTo(400);
  }

  @Test
  void aShiftAlreadyOpenCanStillBeClosedAfterMoneyIsTakenAway() throws Exception {
    var id = role("Thu ngân tối", "CASHIER", "");
    var person = holder(id);
    openShift(person);
    ok(put(path(id)), shop.owner(), json("Thu ngân tối", "CASHIER", "SHIFT", true, 0));

    var mine = JsonPath.<String>read(read(inStore("/shifts/mine"), person), "$.shift.id");
    var pay = inStore("/orders/" + UUID.randomUUID() + "/payments/" + UUID.randomUUID());
    assertThat(status(put(pay), person, "{\"amount\": 1000, \"tendered\": 1000}")).isEqualTo(403);
    ok(put(inStore("/shifts/" + mine + "/count")), person, "{\"countedCash\": 0}");
    var again = "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(UUID.randomUUID());
    assertThat(status(put(inStore("/shifts/" + UUID.randomUUID())), person, again)).isEqualTo(403);
  }

  @Test
  void closingSomeoneElsesShiftIsPartOfTheDayBook() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    openShift(cashier);
    var shift = JsonPath.<String>read(read(inStore("/shifts/mine"), cashier), "$.shift.id");
    var count = "{\"countedCash\": 0}";
    var less = holder(role("Quản lý bếp", "MANAGER", "DAY"));
    assertThat(status(put(inStore("/shifts/" + shift + "/count")), less, count)).isEqualTo(403);
    ok(put(inStore("/shifts/" + shift + "/count")), member("MANAGER", shop.store1()), count);
  }

  @Test
  void theAuditLogKeepsWhatWasOffBeforeAndAfter() throws Exception {
    var id = role("Phụ quầy", "CASHIER", "QUOTE");
    ok(put(path(id)), shop.owner(), json("Phụ quầy", "CASHIER", "BOOKING", true, 0));
    var entries = stored("select payload::text from audit_log where action = 'SHOP_ROLE_CHANGED'");
    assertThat(entries).hasSize(1);
    assertThat(entries.getFirst()).contains("QUOTE", "BOOKING");
  }

  // ---

  private record Door(String method, String path, String body) {}

  private List<Door> doors(String right) {
    var order = inStore("/orders/" + UUID.randomUUID());
    var any = UUID.randomUUID();
    return switch (right) {
      case "DISCOUNT" ->
          List.of(
              new Door(
                  "PUT",
                  order + "/discounts/" + any,
                  "{\"percent\": 1, \"reason\": \"REGULAR_CUSTOMER\"}"),
              new Door(
                  "PUT",
                  inStore("/order-lines/" + any + "/gifts/" + any),
                  "{\"quantity\": 1, \"reason\": \"APOLOGY\"}"));
      case "RETURN" ->
          List.of(
              new Door(
                  "PUT",
                  inStore("/payments/" + any + "/refunds/" + any),
                  "{\"amount\": 1000, \"reason\": \"Món nguội\"}"),
              new Door(
                  "PUT",
                  order + "/returns/" + any,
                  """
                  {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
                   "reason": "CHANGED_MIND", "amount": 1000, "exchange": []}\
                  """
                      .formatted(any)));
      case "CREDIT" ->
          List.of(
              new Door(
                  "PUT",
                  order + "/credits/" + any,
                  "{\"customerId\": \"%s\", \"amount\": 1000}".formatted(any)));
      case "CASH_MOVE" ->
          List.of(
              new Door(
                  "PUT",
                  inStore("/shifts/" + any + "/movements/" + any),
                  "{\"kind\": \"PAY_OUT\", \"amount\": 1000, \"reason\": \"Mua đá\"}"));
      case "MENU" ->
          List.of(
              new Door(
                  "PUT",
                  "/api/v1/menu/categories/" + any,
                  "{\"name\": \"Món\", \"position\": 0, \"active\": true}"));
      case "STORE_PRICE" ->
          List.of(new Door("PUT", inStore("/menu/items/" + any + "/price"), "{\"price\": 1000}"));
      case "REPORTS" ->
          List.of(
              new Door("GET", inStore("/sales-report?" + period()), null),
              new Door("GET", inStore("/margin-report?" + period()), null),
              new Door("GET", inStore("/stock-losses?" + period()), null));
      case "STAFF" ->
          List.of(
              new Door("GET", "/api/v1/members", null),
              new Door(
                  "POST",
                  "/api/v1/invitations",
                  "{\"email\": \"moi@x.vn\", \"role\": \"CASHIER\", \"storeIds\": [\"%s\"]}"
                      .formatted(shop.store1())));
      default -> throw new IllegalArgumentException(right);
    };
  }

  private int knock(Door door, UUID person) throws Exception {
    MockHttpServletRequestBuilder request =
        switch (door.method()) {
          case "GET" -> get(door.path());
          case "POST" -> post(door.path());
          default -> put(door.path());
        };
    int answer = status(request, person, door.body());
    assertThat(answer).as("lời gọi phải đúng dạng: " + door).isNotEqualTo(400);
    return answer;
  }

  private UUID role(String name, String jobs, String denied) throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(id)), shop.owner(), json(name, jobs, denied, true, null));
    return id;
  }

  /** Người làm ở cửa hàng 1 với vai trò riêng này. */
  private UUID holder(UUID role) throws Exception {
    return holder(role, shop.store1());
  }

  private UUID holder(UUID role, UUID... stores) throws Exception {
    var person = member("WAITER", stores);
    assertThat(give(shop.owner(), person, role, stores)).isEqualTo(204);
    return person;
  }

  private int give(UUID by, UUID person, UUID role) throws Exception {
    return give(by, person, role, shop.store1());
  }

  private int give(UUID by, UUID person, UUID role, UUID... stores) throws Exception {
    return status(
        put("/api/v1/members/" + person + "/access"),
        by,
        "{\"role\": \"WAITER\", \"shopRoleId\": \"%s\", \"storeIds\": %s}"
            .formatted(
                role,
                list(Arrays.stream(stores).map(UUID::toString).collect(Collectors.joining(",")))));
  }

  private String invite(String email, UUID role) {
    return "{\"email\": \"%s\", \"role\": \"WAITER\", \"shopRoleId\": \"%s\", \"storeIds\": [\"%s\"]}"
        .formatted(email, role, shop.store1());
  }

  private void openShift(UUID person) throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        person,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private List<UUID> twoLines(UUID waiter) throws Exception {
    var pho = addItem("Phở", 50_000);
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            waiter,
            "{\"tableId\": \"%s\"}".formatted(table));
    var order = inStore("/orders/" + JsonPath.read(opened, "$.orderId"));
    ok(
        put(order + "/rounds/" + UUID.randomUUID()),
        waiter,
        "{\"lines\": [%1$s, %1$s]}"
            .formatted("{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}".formatted(pho)));
    return JsonPath.<List<String>>read(read(order, waiter), "$.lines[*].id").stream()
        .map(UUID::fromString)
        .toList();
  }

  private UUID askCancel(UUID person, UUID line) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + id)),
        person,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    return id;
  }

  private String decision(UUID request) {
    return inStore("/cancel-requests/" + request + "/decision");
  }

  private List<String> stored(String sql) {
    return inTenant(shop.id(), () -> jdbc.sql(sql).query(String.class).list());
  }

  private static String period() {
    var today = BusinessDay.of(Instant.now());
    return "from=" + today + "&to=" + today;
  }

  private static String stockItem() {
    return "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}";
  }

  private static String path(UUID id) {
    return "/api/v1/shop-roles/" + id;
  }

  private static String json(
      String name, String jobs, String denied, boolean active, Integer version) {
    return "{\"name\": \"%s\", \"roles\": %s, \"denied\": %s, \"active\": %b, \"version\": %s}"
        .formatted(name, list(jobs), list(denied), active, version);
  }

  private static String list(String names) {
    return Arrays.stream(names.split(","))
        .filter(n -> !n.isBlank())
        .map(n -> "\"" + n + "\"")
        .collect(Collectors.joining(",", "[", "]"));
  }
}
