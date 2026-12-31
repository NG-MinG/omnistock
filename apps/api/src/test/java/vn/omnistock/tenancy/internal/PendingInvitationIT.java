package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** docs/specs/TEN-14. */
class PendingInvitationIT extends ShopIT {
  private static final String LIST = "/api/v1/invitations";

  /** AC1, AC2. */
  @Test
  void aPendingInvitationIsListedWithoutItsCodeUntilAccepted() throws Exception {
    var person = UUID.randomUUID();
    var code = invite(shop.owner(), person, "CASHIER", shop.store1());
    var list = read(LIST, shop.owner());
    assertThat(JsonPath.<List<?>>read(list, "$")).hasSize(1);
    assertThat(JsonPath.<String>read(list, "$[0].email")).isEqualTo(person + "@x.vn");
    assertThat(JsonPath.<String>read(list, "$[0].name")).isEqualTo("Lan");
    assertThat(JsonPath.<String>read(list, "$[0].role")).isEqualTo("CASHIER");
    assertThat(JsonPath.<List<String>>read(list, "$[0].storeIds"))
        .containsExactly(shop.store1().toString());
    assertThat(JsonPath.<String>read(list, "$[0].invitedBy")).isEqualTo(shop.owner().toString());
    assertThat(JsonPath.<Boolean>read(list, "$[0].expired")).isFalse();
    assertThat(list).doesNotContain(code.substring(code.indexOf('.') + 1)).doesNotContain("ash");

    assertThat(accept(person, code)).isEqualTo(200);
    assertThat(read(LIST, shop.owner())).isEqualTo("[]");
  }

  /** AC3, AC11. */
  @Test
  void aRevokedLinkIsDeadAndLooksLikeAWrongOne() throws Exception {
    var person = UUID.randomUUID();
    var code = invite(shop.owner(), person, "CASHIER", shop.store1());
    var id = onlyId();
    assertThat(revoke(shop.owner(), id)).isEqualTo(204);
    assertThat(revoke(shop.owner(), id)).isEqualTo(204);
    assertThat(accept(person, code)).isEqualTo(404);
    assertThat(read(LIST, shop.owner())).isEqualTo("[]");
    assertThat(logged("INVITATION_REVOKED")).isEqualTo(1);
    assertThat(refusal(renewal(id), shop.owner(), null)).isEqualTo("409 INVITATION_GONE");
  }

  /** AC4, AC5. */
  @Test
  void renewingReplacesTheLinkAndKeepsEverythingElse() throws Exception {
    var person = UUID.randomUUID();
    var old = invite(shop.owner(), person, "WAITER", shop.store2());
    var id = onlyId();
    expire(id);
    assertThat(JsonPath.<Boolean>read(read(LIST, shop.owner()), "$[0].expired")).isTrue();

    var fresh = JsonPath.<String>read(ok(renewal(id), shop.owner(), null), "$.code");
    var list = read(LIST, shop.owner());
    assertThat(JsonPath.<List<?>>read(list, "$")).hasSize(1);
    assertThat(JsonPath.<Boolean>read(list, "$[0].expired")).isFalse();
    // Danh sách cũ còn mã lời mời đã bị thay: không được báo là đã hủy xong.
    assertThat(refusal(revocation(id), shop.owner(), null)).isEqualTo("409 INVITATION_GONE");

    assertThat(accept(person, old)).isEqualTo(404);
    assertThat(accept(person, fresh)).isEqualTo(200);
    var member = "$[?(@.userId == '" + person + "')]";
    var members = read("/api/v1/members", shop.owner());
    assertThat(JsonPath.<List<String>>read(members, member + ".name")).containsExactly("Lan");
    assertThat(JsonPath.<List<String>>read(members, member + ".role")).containsExactly("WAITER");
    assertThat(JsonPath.<List<List<String>>>read(members, member + ".storeIds"))
        .containsExactly(List.of(shop.store2().toString()));
  }

  /** AC6, AC7. */
  @Test
  void onlyALiveInvitationHoldsAPlaceInThePlan() throws Exception {
    limitStaff(2);
    invite(shop.owner(), UUID.randomUUID(), "CASHIER", shop.store1());
    var id = onlyId();
    var other = body(UUID.randomUUID(), "CASHIER", shop.store1());
    assertThat(refusal(post(LIST), shop.owner(), other)).isEqualTo("409 PLAN_STAFF_LIMIT");
    assertThat(revoke(shop.owner(), id)).isEqualTo(204);
    ok(post(LIST), shop.owner(), other);

    var late = onlyId();
    expire(late);
    member("CASHIER", shop.store1());
    assertThat(refusal(renewal(late), shop.owner(), null)).isEqualTo("409 PLAN_STAFF_LIMIT");
    assertThat(onlyId()).isEqualTo(late);
  }

  /** AC8. */
  @Test
  void aStoppedRoleCannotBeRenewedAndRevokingFreesTheRole() throws Exception {
    var role = UUID.randomUUID();
    ok(put("/api/v1/shop-roles/" + role), shop.owner(), role(true, 0));
    ok(
        post(LIST),
        shop.owner(),
        "{\"email\":\"a@x.vn\",\"role\":\"CASHIER\",\"shopRoleId\":\"%s\",\"storeIds\":[\"%s\"]}"
            .formatted(role, shop.store1()));
    var id = onlyId();
    assertThat(refusal(put("/api/v1/shop-roles/" + role), shop.owner(), role(false, 0)))
        .isEqualTo("409 ROLE_IN_USE");
    expire(id);
    ok(put("/api/v1/shop-roles/" + role), shop.owner(), role(false, 0));
    assertThat(refusal(renewal(id), shop.owner(), null)).isEqualTo("409 ROLE_STOPPED");
    assertThat(onlyId()).isEqualTo(id);

    ok(put("/api/v1/shop-roles/" + role), shop.owner(), role(true, 1));
    ok(renewal(id), shop.owner(), null);
    assertThat(revoke(shop.owner(), onlyId())).isEqualTo(204);
    ok(put("/api/v1/shop-roles/" + role), shop.owner(), role(false, 2));
  }

  /** AC9. */
  @Test
  void aManagerOnlyHandlesInvitationsBelowThemInTheirOwnStores() throws Exception {
    var manager = member("MANAGER", shop.store1());
    invite(shop.owner(), UUID.randomUUID(), "CASHIER", shop.store1());
    var mine = onlyId();
    for (var hidden :
        List.of(
            body(UUID.randomUUID(), "OWNER"),
            body(UUID.randomUUID(), "MANAGER", shop.store1()),
            body(UUID.randomUUID(), "CASHIER", shop.store1(), shop.store2()))) {
      ok(post(LIST), shop.owner(), hidden);
    }
    assertThat(ids(manager)).containsExactly(mine);
    for (var id : ids(shop.owner())) {
      if (!id.equals(mine)) {
        assertThat(status(renewal(id), manager, null)).isEqualTo(404);
        assertThat(revoke(manager, id)).isEqualTo(404);
      }
    }
    assertThat(ids(shop.owner())).hasSize(4);
    assertThat(revoke(manager, mine)).isEqualTo(204);
  }

  /** AC10. */
  @Test
  void staffAndOtherShopsAreKeptOut() throws Exception {
    invite(shop.owner(), UUID.randomUUID(), "CASHIER", shop.store1());
    var id = onlyId();
    for (var role : List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE", "DRIVER")) {
      var person = member(role, shop.store1());
      assertThat(status(get(LIST), person, null)).as(role).isEqualTo(403);
      assertThat(status(renewal(id), person, null)).as(role).isEqualTo(403);
      assertThat(revoke(person, id)).as(role).isEqualTo(403);
    }
    var first = shop;
    shop = openShop();
    assertThat(read(LIST, shop.owner())).isEqualTo("[]");
    assertThat(status(renewal(id), shop.owner(), null)).isEqualTo(404);
    assertThat(revoke(shop.owner(), id)).isEqualTo(404);
    shop = first;
    assertThat(onlyId()).isEqualTo(id);
  }

  /** AC11. */
  @Test
  void anAcceptedInvitationCannotBeTakenBack() throws Exception {
    var person = UUID.randomUUID();
    var code = invite(shop.owner(), person, "CASHIER", shop.store1());
    var id = onlyId();
    accept(person, code);
    assertThat(refusal(revocation(id), shop.owner(), null)).isEqualTo("409 INVITATION_USED");
    assertThat(refusal(renewal(id), shop.owner(), null)).isEqualTo("409 INVITATION_USED");
  }

  /** AC12. */
  @Test
  void acceptingAndRevokingAtOnceLeavesOneWinner() throws Exception {
    for (int round = 0; round < 4; round++) {
      var person = UUID.randomUUID();
      var code = invite(shop.owner(), person, "CASHIER", shop.store1());
      var id = onlyId();
      var results =
          overlap("invitation", id, () -> accept(person, code), () -> revoke(shop.owner(), id));
      var joined = read("/api/v1/members", shop.owner()).contains(person.toString());
      assertThat(results).isEqualTo(joined ? List.of(200, 409) : List.of(404, 204));
      assertThat(ids(shop.owner())).isEmpty();
    }
  }

  /** AC13. */
  @Test
  void twoRenewalsAtOnceNeverLeaveTwoWorkingLinks() throws Exception {
    invite(shop.owner(), UUID.randomUUID(), "CASHIER", shop.store1());
    var id = onlyId();
    var results =
        overlap(
            "invitation",
            id,
            () -> status(renewal(id), shop.owner(), null),
            () -> status(renewal(id), shop.owner(), null));
    assertThat(results).containsExactlyInAnyOrder(200, 409);
    assertThat(ids(shop.owner())).hasSize(1);
  }

  /** Tạo lại và nhận cùng lúc, kèm vai trò riêng: hai bên không được khóa chéo nhau. */
  @Test
  void renewingWhileAcceptingWithAShopRoleDoesNotDeadlock() throws Exception {
    var role = UUID.randomUUID();
    ok(put("/api/v1/shop-roles/" + role), shop.owner(), role(true, 0));
    var person = UUID.randomUUID();
    var body =
        "{\"email\":\"%s@x.vn\",\"role\":\"CASHIER\",\"shopRoleId\":\"%s\",\"storeIds\":[\"%s\"]}"
            .formatted(person, role, shop.store1());
    var code = JsonPath.<String>read(ok(post(LIST), shop.owner(), body), "$.code");
    var id = onlyId();
    var results =
        overlap(
            "shop_role",
            role,
            () -> accept(person, code),
            () -> status(renewal(id), shop.owner(), null));
    assertThat(results).isIn(List.of(200, 409), List.of(404, 200));
  }

  // --- thao tác dùng chung ---

  private String invite(UUID by, UUID person, String role, UUID... stores) throws Exception {
    return JsonPath.read(ok(post(LIST), by, body(person, role, stores)), "$.code");
  }

  private static String body(UUID person, String role, UUID... stores) {
    var ids = List.of(stores).stream().map(s -> "\"" + s + "\"").toList();
    return "{\"email\":\"%s@x.vn\",\"name\":\"Lan\",\"role\":\"%s\",\"storeIds\":%s}"
        .formatted(person, role, ids);
  }

  private static String role(boolean active, int version) {
    return """
    {"name": "Thu ngân kiêm kho", "roles": ["CASHIER"], "denied": [], "active": %s, "version": %d}\
    """
        .formatted(active, version);
  }

  private int accept(UUID person, String code) throws Exception {
    return mvc.perform(
            post(LIST + "/accept")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"" + code + "\"}")
                .with(login(person, person + "@x.vn")))
        .andReturn()
        .getResponse()
        .getStatus();
  }

  private static MockHttpServletRequestBuilder renewal(UUID id) {
    return post(LIST + "/" + id + "/renewal");
  }

  private static MockHttpServletRequestBuilder revocation(UUID id) {
    return put(LIST + "/" + id + "/revocation");
  }

  private int revoke(UUID by, UUID id) throws Exception {
    return status(revocation(id), by, null);
  }

  private List<UUID> ids(UUID person) throws Exception {
    return JsonPath.<List<String>>read(read(LIST, person), "$[*].id").stream()
        .map(UUID::fromString)
        .toList();
  }

  private UUID onlyId() throws Exception {
    var ids = ids(shop.owner());
    assertThat(ids).hasSize(1);
    return ids.getFirst();
  }

  private void expire(UUID id) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update invitation set expires_at = now() - interval '1 minute' where id = ?")
                .param(id)
                .update());
  }

  private void limitStaff(int most) {
    asAdmin()
        .sql(
            "update tenant set plan_name = 'Gói thử', plan_ends_on = current_date + 30, max_staff = ? where id = ?")
        .params(most, shop.id())
        .update();
  }

  private long logged(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = ?")
                .param(action)
                .query(Long.class)
                .single());
  }
}
