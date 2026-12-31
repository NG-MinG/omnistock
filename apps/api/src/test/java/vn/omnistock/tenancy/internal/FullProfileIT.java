package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/TEN-13. Phần đại lý nằm ở PartnerIT. */
class FullProfileIT extends ShopIT {
  private static final String DETAILS =
      """
      {"email": "lan@example.com", "birthday": "1990-02-28", "address": " 5 Lê Lợi ",
       "note": "Thích ngồi gần cửa", "companyName": "Công ty Hoa Sen", "taxCode": "0312345678",
       "billingAddress": "9 Hai Bà Trưng"}\
      """;
  private static final List<String> SECRETS =
      List.of("lan@example.com", "1990-02-28", "Lê Lợi", "gần cửa", "0312345678", "Hai Bà Trưng");

  private final UUID customer = UUID.randomUUID();
  private final UUID supplier = UUID.randomUUID();

  private static String customerJson(String details, Integer version) {
    return """
    {"name": "Chị Lan", "phone": "0901234567", "marketing": false, "creditLimit": 0,
     "creditDays": 30, "details": %s, "version": %s}\
    """
        .formatted(details, version);
  }

  private String saveCustomer(String details, Integer version) throws Exception {
    return ok(put("/api/v1/customers/" + customer), shop.owner(), customerJson(details, version));
  }

  private String find(String path, UUID person, String typed) throws Exception {
    return ok(post("/api/v1/customers/" + path), person, "{\"query\": \"%s\"}".formatted(typed));
  }

  private List<String> audited(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select payload::text from audit_log where action = ? order by seq")
                .param(action)
                .query(String.class)
                .list());
  }

  private String profileOf(UUID person) throws Exception {
    var all = read("/api/v1/members", shop.owner());
    var found =
        JsonPath.<List<Map<String, Object>>>read(all, "$[?(@.userId == '" + person + "')].profile");
    return found.getFirst().toString();
  }

  @Test
  void keepsEveryCustomerFieldAndResendingWritesNothing() throws Exception {
    var saved = saveCustomer(DETAILS, null);
    saveCustomer(DETAILS, null);
    var details = JsonPath.<Map<String, Object>>read(saved, "$.details");
    assertThat(details)
        .containsEntry("email", "lan@example.com")
        .containsEntry("birthday", "1990-02-28")
        .containsEntry("address", "5 Lê Lợi")
        .containsEntry("companyName", "Công ty Hoa Sen")
        .containsEntry("taxCode", "0312345678")
        .containsEntry("billingAddress", "9 Hai Bà Trưng");
    assertThat(audited("CUSTOMER_CREATED"))
        .singleElement()
        .asString()
        .contains("companyName")
        .doesNotContain(SECRETS);

    // Trang cũ không biết có hồ sơ: đổi tên mà hồ sơ còn nguyên.
    var renamed = customerJson("null", 0).replace("Chị Lan", "Chị Lan Anh");
    var kept = ok(put("/api/v1/customers/" + customer), shop.owner(), renamed);
    assertThat(JsonPath.<Map<String, Object>>read(kept, "$.details")).isEqualTo(details);

    var cleared = saveCustomer("{\"email\": \"\", \"taxCode\": \"\"}", 1);
    assertThat(JsonPath.<Map<String, Object>>read(cleared, "$.details").values())
        .containsOnlyNulls();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "\"taxCode\": \"12345\"",
        "\"email\": \"khong-phai-email\"",
        "\"birthday\": \"1850-01-01\"",
        "\"birthday\": \"2999-01-01\"",
        "\"address\": \"Dòng 1\\nDòng 2\""
      })
  void refusesDetailsThatCannotBeRight(String field) throws Exception {
    assertThat(
            refusal(
                put("/api/v1/customers/" + customer),
                shop.owner(),
                customerJson("{" + field + "}", null)))
        .isEqualTo("400 VALIDATION_FAILED");
  }

  @Test
  void cashiersFindTheCompanyWithoutSeeingTheProfile() throws Exception {
    saveCustomer(DETAILS, null);
    var cashier = member("CASHIER", shop.store1());
    var seen = find("lookup", cashier, "hoa sen");
    assertThat(JsonPath.<List<String>>read(seen, "$[*].id")).containsExactly(customer.toString());
    assertThat(seen).doesNotContain(SECRETS).doesNotContain("Hoa Sen");
    assertThat(status(post("/api/v1/customers/search"), cashier, "{\"query\": \"hoa sen\"}"))
        .isEqualTo(403);
  }

  @Test
  void erasingACustomerErasesTheWholeProfile() throws Exception {
    saveCustomer(DETAILS, null);
    ok(put("/api/v1/customers/" + customer + "/erasure"), shop.owner(), null);
    assertThat(find("lookup", shop.owner(), "hoa sen")).isEqualTo("[]");
    var left =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select row_to_json(c)::text from customer c where id = ?")
                    .param(customer)
                    .query(String.class)
                    .single());
    assertThat(left).doesNotContain(SECRETS).doesNotContain("Hoa Sen").doesNotContain("hoa sen");
  }

  @Test
  void onlyManagersSeeTheSupplierProfile() throws Exception {
    var json =
        """
        {"name": "Cô Tư", "phone": "0901111222", "active": true, "version": %s, "details": %s}\
        """;
    var details =
        """
        {"contactName": "Anh Tài", "email": "tai@example.com", "address": "Chợ Bến Thành",
         "taxCode": "0312345678-001", "note": "Giao trước 6 giờ"}\
        """;
    ok(put("/api/v1/suppliers/" + supplier), shop.owner(), json.formatted("null", details));
    var kept =
        ok(put("/api/v1/suppliers/" + supplier), shop.owner(), json.formatted("null", "null"));
    assertThat(JsonPath.<String>read(kept, "$.details.contactName")).isEqualTo("Anh Tài");
    assertThat(audited("SUPPLIER_CHANGED")).isEmpty();
    assertThat(audited("SUPPLIER_CREATED"))
        .singleElement()
        .asString()
        .contains("contactName")
        .doesNotContain("Anh Tài", "tai@example.com");

    var manager = member("MANAGER", shop.store1());
    assertThat(read(inStore("/suppliers"), manager)).contains("Anh Tài", "Giao trước 6 giờ");
    for (var role : List.of("WAREHOUSE", "CASHIER")) {
      var list = read(inStore("/suppliers"), member(role, shop.store1()));
      assertThat(JsonPath.<Object>read(list, "$[0].details")).isNull();
    }
  }

  @Test
  void managersKeepTheProfileOfTheirOwnPeople() throws Exception {
    var manager = member("MANAGER", shop.store1());
    var waiter = member("SELLER", shop.store1());
    var elsewhere = member("SELLER", shop.store2());
    var body = "{\"phone\": \"0903 333 444\", \"startedOn\": \"2026-01-05\", \"note\": \"Ca tối\"}";
    ok(put("/api/v1/members/" + waiter + "/profile"), manager, body);
    ok(put("/api/v1/members/" + waiter + "/profile"), manager, body);
    assertThat(profileOf(waiter)).contains("0903 333 444", "2026-01-05", "Ca tối");
    assertThat(audited("MEMBER_PROFILE_CHANGED"))
        .singleElement()
        .asString()
        .contains("startedOn")
        .doesNotContain("0903", "Ca tối");

    assertThat(status(put("/api/v1/members/" + elsewhere + "/profile"), manager, body))
        .isEqualTo(404);
    assertThat(status(put("/api/v1/members/" + waiter + "/profile"), waiter, body)).isEqualTo(404);
    assertThat(status(get("/api/v1/members"), waiter, null)).isEqualTo(403);
    assertThat(
            refusal(put("/api/v1/members/" + waiter + "/profile"), manager, "{\"phone\": \"abc\"}"))
        .isEqualTo("400 VALIDATION_FAILED");

    ok(post("/api/v1/members/" + waiter + "/disable"), manager, null);
    assertThat(profileOf(waiter)).contains("2026-01-05").doesNotContain("0903", "Ca tối");
    assertThat(refusal(put("/api/v1/members/" + waiter + "/profile"), manager, body))
        .isEqualTo("409 MEMBER_DISABLED");
  }

  @Test
  void onlyTheOwnerKeepsTheContact() throws Exception {
    var body = "{\"person\": \" Bà Lan \", \"phone\": \"0905555666\", \"address\": \"1 Lê Duẩn\"}";
    assertThat(JsonPath.<Object>read(read("/api/v1/contact", shop.owner()), "$.person")).isNull();
    ok(put("/api/v1/contact"), shop.owner(), body);
    ok(put("/api/v1/contact"), shop.owner(), body);
    assertThat(JsonPath.<String>read(read("/api/v1/contact", shop.owner()), "$.person"))
        .isEqualTo("Bà Lan");
    assertThat(audited("CONTACT_CHANGED"))
        .singleElement()
        .asString()
        .contains("person")
        .doesNotContain("Bà Lan", "0905555666");
    var manager = member("MANAGER", shop.store1(), shop.store2());
    assertThat(status(get("/api/v1/contact"), manager, null)).isEqualTo(403);
    assertThat(status(put("/api/v1/contact"), manager, body)).isEqualTo(403);
    assertThat(status(get("/api/v1/contact"), openShop().owner(), null)).isEqualTo(403);
  }

  @Test
  void theReceiptNoteStaysUntilSomeoneClearsIt() throws Exception {
    var path = "/api/v1/stores/" + shop.store1();
    var json = "{\"name\": \"CH\", \"receiptNote\": %s, \"version\": %d}";
    ok(put(path), shop.owner(), json.formatted("\"Wi-Fi: phobo\\nMở 6:00\"", 0));
    ok(put(path), shop.owner(), "{\"name\": \"CH mới\", \"version\": 1}");
    assertThat(JsonPath.<String>read(read(path, shop.owner()), "$.receiptNote"))
        .isEqualTo("Wi-Fi: phobo\nMở 6:00");
    for (var wrong : List.of("a".repeat(201), "1\\n2\\n3\\n4\\n5")) {
      assertThat(refusal(put(path), shop.owner(), json.formatted("\"" + wrong + "\"", 2)))
          .isEqualTo("400 VALIDATION_FAILED");
    }
    ok(put(path), shop.owner(), json.formatted("\"\"", 2));
    assertThat(JsonPath.<Object>read(read(path, shop.owner()), "$.receiptNote")).isNull();
    assertThat(audited("STORE_RECEIPT_NOTE_CHANGED")).hasSize(2);
  }

  @Test
  void theTrainingShopStartsWithoutPrivateDetails() throws Exception {
    var waiter = member("SELLER", shop.store1());
    ok(
        put("/api/v1/members/" + waiter + "/profile"),
        shop.owner(),
        "{\"phone\": \"0903333444\", \"note\": \"Ca tối\"}");
    ok(put("/api/v1/contact"), shop.owner(), "{\"person\": \"Bà Lan\"}");
    var training = UUID.randomUUID();
    ok(put("/api/v1/training/" + training), shop.owner(), null);
    var copied =
        inTenant(
            training,
            () ->
                jdbc.sql(
                        "select (select count(*) from membership where phone is not null"
                            + " or note is not null) + (select count(*) from tenant"
                            + " where id = current_tenant_id() and contact_name is not null)")
                    .query(Long.class)
                    .single());
    assertThat(copied).isZero();
  }
}
