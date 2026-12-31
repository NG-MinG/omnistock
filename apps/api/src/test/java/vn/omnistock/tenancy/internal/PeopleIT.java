package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.util.Throwables.getStackTrace;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.PostgresIT;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;

/** Tiêu chí AC1–AC7, AC9 của docs/specs/TEN-1. */
@ExtendWith(OutputCaptureExtension.class)
class PeopleIT extends PostgresIT {
  @Autowired InvitationRepository invitations;
  @Autowired StaffDirectory staff;

  record Person(UUID id, String email) {
    static Person random() {
      var id = UUID.randomUUID();
      return new Person(id, id + "@x.vn");
    }
  }

  record Shop(UUID id, Person owner, String storeId) {}

  @Test
  void ownerJoinsByInvitationAndSeesOnlyOwnTenants() throws Exception {
    var shop = openShop();
    openShop();
    var mine = call(get("/api/v1/me/tenants"), shop.owner(), null).getContentAsString();
    assertThat(JsonPath.<List<String>>read(mine, "$[*].id")).containsExactly(shop.id().toString());
    assertThat(status(get("/api/v1/me/tenants"), Person.random(), null)).isEqualTo(200);
  }

  @Test
  void onlyOperatorsOpenShops() throws Exception {
    var shop = openShop();
    var body = tenantJson(randomTaxCode(), "z@x.vn");
    assertThat(status(put("/api/v1/platform/tenants/" + UUID.randomUUID()), shop.owner(), body))
        .isEqualTo(403);
  }

  @Test
  void repeatedRegistrationKeepsOneShopAndReplacesTheCode() throws Exception {
    var id = UUID.randomUUID();
    var tax = randomTaxCode();
    var owner = Person.random();
    var first = register(id, tax, owner.email());
    var second = register(id, tax, owner.email());
    assertThat(first.getStatus()).isEqualTo(201);
    assertThat(second.getStatus()).isEqualTo(200);
    assertThat(inTenant(id, () -> count("store"))).isEqualTo(1);

    assertThat(accept(owner, code(first))).isEqualTo(404);
    assertThat(accept(owner, code(second))).isEqualTo(200);
    // Đã có chủ: người vận hành không thể tự mời thêm chủ vào cửa hàng.
    assertThat(register(id, tax, "attacker@x.vn").getStatus()).isEqualTo(409);
    // Trùng mã số thuế với cửa hàng khác, hoặc cùng ID nhưng khác mã số thuế.
    assertThat(register(UUID.randomUUID(), tax, "b@x.vn").getStatus()).isEqualTo(409);
    assertThat(register(id, randomTaxCode(), "b@x.vn").getStatus()).isEqualTo(409);
  }

  @Test
  void invitationWorksOnceForTheRightVerifiedEmailBeforeExpiry() throws Exception {
    var shop = openShop();
    var person = Person.random();
    var code = invite(shop, shop.owner(), person, "CASHIER");

    assertThat(accept(Person.random(), code)).isEqualTo(404);
    assertThat(accept(new Person(person.id(), person.email().toUpperCase(Locale.ROOT)), code))
        .isEqualTo(200);
    assertThat(accept(person, code)).isEqualTo(404);

    var late = Person.random();
    var lateCode = invite(shop, shop.owner(), late, "CASHIER");
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "update invitation set expires_at = now() - interval '1 minute' where email = ?")
                .param(late.email())
                .update());
    assertThat(accept(late, lateCode)).isEqualTo(404);
    assertThat(accept(late, "rác")).isEqualTo(404);
    assertThat(accept(late, shop.id() + ".rác")).isEqualTo(404);
  }

  @Test
  void disabledMemberLosesAccessOnTheNextRequestAndCanBeInvitedBack() throws Exception {
    var shop = openShop();
    var cashier = join(shop, "CASHIER");
    assertThat(status(get("/api/v1/stores"), cashier, shop.id(), null)).isEqualTo(200);
    assertThat(disable(shop, shop.owner(), cashier)).isEqualTo(204);
    assertThat(status(get("/api/v1/stores"), cashier, shop.id(), null)).isEqualTo(403);

    assertThat(accept(cashier, invite(shop, shop.owner(), cashier, "SELLER"))).isEqualTo(200);
    assertThat(status(get("/api/v1/stores"), cashier, shop.id(), null)).isEqualTo(200);
  }

  /** TEN-5 AC1–AC7. */
  @Test
  void suspendedShopIsClosedToEveryoneUntilReopened() throws Exception {
    var shop = openShop();
    var cashier = join(shop, "CASHIER");
    assertThat(suspend(shop.id(), true, "Có tranh chấp chủ quán")).isEqualTo(204);
    assertThat(suspend(shop.id(), true, "Bấm lại")).isEqualTo(204);

    for (var person : List.of(shop.owner(), cashier)) {
      var refused = call(get("/api/v1/stores"), person, shop.id(), null);
      assertThat(refused.getStatus()).isEqualTo(403);
      assertThat(refused.getContentAsString())
          .contains("TENANT_SUSPENDED")
          .doesNotContain("tranh chấp");
    }
    // Người ngoài không được biết cửa hàng đang bị khóa.
    var stranger = call(get("/api/v1/stores"), Person.random(), shop.id(), null);
    assertThat(stranger.getStatus()).isEqualTo(403);
    assertThat(stranger.getContentAsString()).doesNotContain("TENANT_SUSPENDED");
    var mine = call(get("/api/v1/me/tenants"), cashier, null).getContentAsString();
    assertThat(JsonPath.<Boolean>read(mine, "$[0].suspended")).isTrue();
    assertThat(mine).doesNotContain("tranh chấp");

    var body = "{\"suspended\":false,\"reason\":\"Tự mở\"}";
    var path = "/api/v1/platform/tenants/" + shop.id() + "/suspension";
    assertThat(status(put(path), shop.owner(), body)).isEqualTo(403);
    assertThat(suspend(shop.id(), false, " ")).isEqualTo(400);
    assertThat(suspend(UUID.randomUUID(), true, "Nhầm mã")).isEqualTo(404);

    assertThat(suspend(shop.id(), false, "Đã xác minh")).isEqualTo(204);
    assertThat(status(get("/api/v1/stores"), cashier, shop.id(), null)).isEqualTo(200);
    var log =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql(
                        """
                        select action || ' ' || (payload ->> 'reason') from audit_log
                        where payload ->> 'reason' is not null order by seq\
                        """)
                    .query(String.class)
                    .list());
    assertThat(log)
        .containsExactly("TENANT_SUSPENDED Có tranh chấp chủ quán", "TENANT_REOPENED Đã xác minh");
  }

  /** TEN-5 AC9, AC10. */
  @Test
  void operatorFindsShopsAndIsToldWhichFieldIsTaken() throws Exception {
    var tax = randomTaxCode();
    var id = UUID.randomUUID();
    register(id, tax, "a@x.vn");
    assertThat(find(tax.substring(2))).contains(id.toString());
    assertThat(find("QUÁN")).hasSizeBetween(1, PlatformTenants.SHOWN);
    assertThat(find("không có quán này")).isEmpty();
    assertThat(find("%")).isEmpty();

    var taken = register(UUID.randomUUID(), tax, "b@x.vn");
    assertThat(taken.getStatus()).isEqualTo(409);
    assertThat(JsonPath.<String>read(taken.getContentAsString(), "$.code"))
        .isEqualTo("TAX_CODE_TAKEN");
  }

  @Test
  void sameUserHasSeparateRolesInTwoShops() throws Exception {
    var first = openShop();
    var second = openShop();
    var both = join(first, "CASHIER");
    assertThat(accept(both, invite(second, second.owner(), both, "MANAGER"))).isEqualTo(200);

    assertThat(status(get("/api/v1/members"), both, first.id(), null)).isEqualTo(403);
    var members = call(get("/api/v1/members"), both, second.id(), null);
    assertThat(members.getStatus()).isEqualTo(200);
    // Danh sách của cửa hàng 2 không được lẫn dòng của chính người này ở cửa hàng 1.
    assertThat(members.getContentAsString()).doesNotContain("CASHIER");
    assertThat(status(get("/api/v1/stores"), first.owner(), second.id(), null)).isEqualTo(403);
  }

  @Test
  void managerCannotEscalate() throws Exception {
    var shop = openShop();
    var manager = join(shop, "MANAGER");
    var cashier = join(shop, "CASHIER");
    for (var role : List.of("OWNER", "MANAGER")) {
      assertThat(
              status(
                  post("/api/v1/invitations"),
                  manager,
                  shop.id(),
                  inviteJson("new@x.vn", role, shop.storeId())))
          .isEqualTo(403);
    }
    assertThat(access(shop, manager, manager, "MANAGER")).isEqualTo(404);
    assertThat(access(shop, manager, cashier, "MANAGER")).isEqualTo(403);
    assertThat(disable(shop, manager, shop.owner())).isEqualTo(404);
    assertThat(access(shop, manager, cashier, "SELLER")).isEqualTo(204);
    assertThat(disable(shop, manager, cashier)).isEqualTo(204);

    // Cửa hàng ngoài phạm vi của quản lý.
    var other = UUID.randomUUID();
    call(put("/api/v1/stores/" + other), shop.owner(), shop.id(), "{\"name\":\"CN2\"}");
    assertThat(
            status(
                post("/api/v1/invitations"),
                manager,
                shop.id(),
                inviteJson("new@x.vn", "CASHIER", other.toString())))
        .isEqualTo(403);
  }

  /** Email nằm ngay trong câu lệnh bị lỗi: hai lời mời cùng chờ cho một email. */
  @Test
  void failedWritesDoNotLeakPersonalData(CapturedOutput output) throws Exception {
    var shop = openShop();
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () -> {
                  for (byte n = 0; n < 2; n++) {
                    invitations.save(
                        new Invitation(
                            "secret@x.vn",
                            "Tên Bí Mật",
                            Role.OWNER,
                            null,
                            List.of(),
                            new byte[] {n},
                            Instant.now(),
                            shop.owner().id()));
                  }
                  invitations.flush();
                  return null;
                }))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasStackTraceContaining("invitation_pending")
        .satisfies(e -> assertThat(getStackTrace(e)).doesNotContain("secret@x.vn", "Tên Bí Mật"));
    assertThat(output).doesNotContain("secret@x.vn", "Tên Bí Mật");
  }

  @Test
  void theNameGivenAtInvitationStaysUntilSomeoneChangesIt() throws Exception {
    var shop = openShop();
    var lan = joinNamed(shop, "  Nguyễn   Thị Lan ");
    assertThat(nameOf(shop, lan)).isEqualTo("Nguyễn Thị Lan");

    // Đổi quyền không đụng tới tên; mời lại mà không ghi tên thì giữ tên cũ.
    assertThat(access(shop, shop.owner(), lan, "SELLER")).isEqualTo(204);
    assertThat(disable(shop, shop.owner(), lan)).isEqualTo(204);
    assertThat(accept(lan, invite(shop, shop.owner(), lan, "CASHIER"))).isEqualTo(200);
    assertThat(nameOf(shop, lan)).isEqualTo("Nguyễn Thị Lan");

    assertThat(rename(shop, shop.owner(), lan, "Lan")).isEqualTo(204);
    assertThat(rename(shop, shop.owner(), lan, "Lan")).isEqualTo(204);
    assertThat(nameOf(shop, lan)).isEqualTo("Lan");
    var log =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select payload::text from audit_log where action = 'MEMBER_RENAMED'")
                    .query(String.class)
                    .list());
    assertThat(log).singleElement().asString().contains("Nguyễn Thị Lan", "\"Lan\"");
    assertThat(rename(shop, shop.owner(), lan, " ")).isEqualTo(204);
    assertThat(nameOf(shop, lan)).isNull();
  }

  @Test
  void onlyWhoManagesAPersonCanRenameThem() throws Exception {
    var shop = openShop();
    var manager = join(shop, "MANAGER");
    var cashier = join(shop, "CASHIER");
    assertThat(rename(shop, cashier, cashier, "Người khác")).isEqualTo(404);
    assertThat(rename(shop, manager, manager, "Người khác")).isEqualTo(404);
    assertThat(rename(shop, manager, shop.owner(), "Người khác")).isEqualTo(404);
    var other = openShop();
    assertThat(rename(other, other.owner(), cashier, "Người khác")).isEqualTo(404);
    assertThat(rename(shop, manager, cashier, "Hùng")).isEqualTo(204);
    assertThat(rename(shop, manager, cashier, "a".repeat(101))).isEqualTo(400);
    assertThat(rename(shop, manager, cashier, "Lan\\u202e")).isEqualTo(400);
    assertThat(nameOf(shop, cashier)).isEqualTo("Hùng");
  }

  @Test
  void peopleWithTheSameNameAreToldApartByEmail() throws Exception {
    var shop = openShop();
    var one = joinNamed(shop, "Lan");
    var two = joinNamed(shop, "lan");
    var three = join(shop, "SELLER");
    var names =
        inTenant(shop.id(), () -> staff.displayNames(List.of(one.id(), two.id(), three.id())));
    assertThat(names)
        .containsEntry(one.id(), "Lan (" + one.email() + ")")
        .containsEntry(two.id(), "lan (" + two.email() + ")")
        .containsEntry(three.id(), three.email().substring(0, three.email().indexOf('@')));
  }

  @Test
  void cannotAssignAStoreOfAnotherShop() throws Exception {
    var shop = openShop();
    var body = inviteJson("new@x.vn", "CASHIER", openShop().storeId());
    assertThat(status(post("/api/v1/invitations"), shop.owner(), shop.id(), body)).isEqualTo(409);
  }

  @Test
  void lastOwnerStaysEvenWhenTwoOwnersRemoveEachOtherAtOnce() throws Exception {
    for (int round = 0; round < 5; round++) {
      var shop = openShop();
      assertThat(disable(shop, shop.owner(), shop.owner())).isEqualTo(409);
      assertThat(access(shop, shop.owner(), shop.owner(), "CASHIER")).isEqualTo(409);

      var second = join(shop, "OWNER");
      try (var pool = Executors.newFixedThreadPool(2)) {
        List<Callable<Integer>> both =
            List.of(
                () -> disable(shop, shop.owner(), second),
                () -> disable(shop, second, shop.owner()));
        for (var result : pool.invokeAll(both)) {
          assertThat(result.get()).isIn(204, 409, 403);
        }
      }
      long owners =
          inTenant(
              shop.id(),
              () ->
                  jdbc.sql("select count(*) from membership where role='OWNER' and status='ACTIVE'")
                      .query(Long.class)
                      .single());
      assertThat(owners).isEqualTo(1);
    }
  }

  @Test
  void everythingIsAuditedWithoutTheSecretCode() throws Exception {
    var shop = openShop();
    var cashier = Person.random();
    var code = invite(shop, shop.owner(), cashier, "CASHIER");
    accept(cashier, code);
    access(shop, shop.owner(), cashier, "SELLER");
    disable(shop, shop.owner(), cashier);

    var log =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select action || payload::text from audit_log order by seq")
                    .query(String.class)
                    .list());
    assertThat(log.stream().map(line -> line.substring(0, line.indexOf('{'))))
        .containsExactly(
            "TENANT_REGISTERED",
            "MEMBER_INVITED",
            "INVITATION_ACCEPTED",
            "MEMBER_INVITED",
            "INVITATION_ACCEPTED",
            "MEMBER_ACCESS_CHANGED",
            "MEMBER_DISABLED");
    assertThat(String.join("", log)).doesNotContain(code.substring(code.indexOf('.') + 1));
  }

  // --- thao tác dùng chung ---

  private Shop openShop() throws Exception {
    var id = UUID.randomUUID();
    var owner = Person.random();
    assertThat(accept(owner, code(register(id, randomTaxCode(), owner.email())))).isEqualTo(200);
    var stores = call(get("/api/v1/stores"), owner, id, null).getContentAsString();
    return new Shop(id, owner, JsonPath.read(stores, "$[0].id"));
  }

  private Person join(Shop shop, String role) throws Exception {
    var person = Person.random();
    assertThat(accept(person, invite(shop, shop.owner(), person, role))).isEqualTo(200);
    return person;
  }

  private String invite(Shop shop, Person by, Person person, String role) throws Exception {
    var response =
        call(
            post("/api/v1/invitations"),
            by,
            shop.id(),
            inviteJson(person.email(), role, shop.storeId()));
    assertThat(response.getStatus()).isEqualTo(201);
    return code(response);
  }

  private int accept(Person person, String code) throws Exception {
    return status(post("/api/v1/invitations/accept"), person, "{\"code\":\"" + code + "\"}");
  }

  private int access(Shop shop, Person by, Person target, String role) throws Exception {
    return status(
        put("/api/v1/members/" + target.id() + "/access"),
        by,
        shop.id(),
        "{\"role\":\"%s\",\"storeIds\":%s}".formatted(role, storesJson(role, shop.storeId())));
  }

  private Person joinNamed(Shop shop, String name) throws Exception {
    var person = Person.random();
    var body =
        "{\"email\":\"%s\",\"name\":\"%s\",\"role\":\"CASHIER\",\"storeIds\":%s}"
            .formatted(person.email(), name, storesJson("CASHIER", shop.storeId()));
    var response = call(post("/api/v1/invitations"), shop.owner(), shop.id(), body);
    assertThat(accept(person, code(response))).isEqualTo(200);
    return person;
  }

  private int rename(Shop shop, Person by, Person target, String name) throws Exception {
    return status(
        put("/api/v1/members/" + target.id() + "/name"),
        by,
        shop.id(),
        "{\"name\":\"" + name + "\"}");
  }

  private @Nullable String nameOf(Shop shop, Person person) throws Exception {
    var members = call(get("/api/v1/members"), shop.owner(), shop.id(), null).getContentAsString();
    return JsonPath.<List<String>>read(members, "$[?(@.userId == '" + person.id() + "')].name")
        .getFirst();
  }

  private int disable(Shop shop, Person by, Person target) throws Exception {
    return status(post("/api/v1/members/" + target.id() + "/disable"), by, shop.id(), null);
  }

  private MockHttpServletResponse register(UUID id, String taxCode, String email) throws Exception {
    return mvc.perform(
            put("/api/v1/platform/tenants/" + id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(tenantJson(taxCode, email))
                .with(operator()))
        .andReturn()
        .getResponse();
  }

  private int suspend(UUID tenant, boolean suspended, String reason) throws Exception {
    return mvc.perform(
            put("/api/v1/platform/tenants/" + tenant + "/suspension")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"suspended\":%s,\"reason\":\"%s\"}".formatted(suspended, reason))
                .with(operator()))
        .andReturn()
        .getResponse()
        .getStatus();
  }

  private List<String> find(String text) throws Exception {
    var found =
        mvc.perform(get("/api/v1/platform/tenants").param("q", text).with(operator()))
            .andReturn()
            .getResponse();
    assertThat(found.getStatus()).isEqualTo(200);
    return JsonPath.read(found.getContentAsString(), "$[*].id");
  }

  private static String tenantJson(String taxCode, String email) {
    return "{\"name\":\"Quán\",\"taxCode\":\"%s\",\"ownerEmail\":\"%s\",\"storeName\":\"CN1\"}"
        .formatted(taxCode, email);
  }

  private static String inviteJson(String email, String role, String storeId) {
    return "{\"email\":\"%s\",\"role\":\"%s\",\"storeIds\":%s}"
        .formatted(email, role, storesJson(role, storeId));
  }

  private static String storesJson(String role, String storeId) {
    return role.equals("OWNER") ? "[]" : "[\"" + storeId + "\"]";
  }

  private static String code(MockHttpServletResponse response) throws Exception {
    return JsonPath.read(response.getContentAsString(), "$.code");
  }

  private int status(MockHttpServletRequestBuilder request, Person who, String json)
      throws Exception {
    return call(request, who, json).getStatus();
  }

  private int status(MockHttpServletRequestBuilder request, Person who, UUID tenant, String json)
      throws Exception {
    return call(request, who, tenant, json).getStatus();
  }

  private MockHttpServletResponse call(
      MockHttpServletRequestBuilder request, Person who, UUID tenant, String json)
      throws Exception {
    return call(request.header("X-Tenant-ID", tenant), who, json);
  }

  private MockHttpServletResponse call(
      MockHttpServletRequestBuilder request, Person who, String json) throws Exception {
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request.with(login(who.id(), who.email()))).andReturn().getResponse();
  }
}
