package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpServletResponse;
import vn.omnistock.ShopIT;

/** docs/specs/TEN-6. Phần khách thấy nằm ở GuestOrderingIT. */
class ShopProfileIT extends ShopIT {
  private static final String ADDRESS = "12 Nguyễn Trãi, Quận 1";

  private static String store(String name, String address, String phone, Integer version) {
    return """
    {"name": "%s", "address": %s, "phone": %s, "version": %s}\
    """
        .formatted(name, quoted(address), quoted(phone), version);
  }

  private static String quoted(Object text) {
    return text == null ? "null" : "\"" + text + "\"";
  }

  private static String logo(UUID photo) {
    return "{\"photoId\": " + quoted(photo) + "}";
  }

  private MockHttpServletResponse saveStore(UUID person, String json) throws Exception {
    return call(put("/api/v1/stores/" + shop.store1()), person, json);
  }

  private int version() throws Exception {
    return (int) number(read("/api/v1/stores/" + shop.store1(), shop.owner()), "$.version");
  }

  private UUID photoOf(UUID tenant) {
    var photo = UUID.randomUUID();
    inTenant(
        tenant,
        () ->
            jdbc.sql(
                    "insert into photo (tenant_id, id, created_by, created_at) values (?,?,?,now())")
                .params(tenant, photo, UUID.randomUUID())
                .update());
    return photo;
  }

  private String logoSeenBy(UUID person) throws Exception {
    return JsonPath.read(read("/api/v1/me/tenants", person), "$[0].logoId");
  }

  private long audited(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = ?")
                .param(action)
                .query(Long.class)
                .single());
  }

  @Test
  void everyoneInTheShopSeesTheLogoAndResendingChangesNothing() throws Exception {
    var photo = photoOf(shop.id());
    var waiter = member("WAITER", shop.store1());

    ok(put("/api/v1/logo"), shop.owner(), logo(photo));
    ok(put("/api/v1/logo"), shop.owner(), logo(photo));
    assertThat(logoSeenBy(waiter)).isEqualTo(photo.toString());
    assertThat(audited("LOGO_CHANGED")).isEqualTo(1);

    ok(put("/api/v1/logo"), shop.owner(), logo(null));
    assertThat(logoSeenBy(waiter)).isNull();
    assertThat(audited("LOGO_CHANGED")).isEqualTo(2);
  }

  @Test
  void logoMustBeAPhotoOfThisShop() throws Exception {
    var photo = photoOf(shop.id());
    ok(put("/api/v1/logo"), shop.owner(), logo(photo));

    var foreign = photoOf(openShop().id());
    assertThat(refusal(put("/api/v1/logo"), shop.owner(), logo(foreign)))
        .isEqualTo("409 DATA_CONFLICT");
    assertThat(refusal(put("/api/v1/logo"), shop.owner(), logo(UUID.randomUUID())))
        .isEqualTo("409 DATA_CONFLICT");
    assertThat(logoSeenBy(shop.owner())).isEqualTo(photo.toString());
    assertThat(audited("LOGO_CHANGED")).isEqualTo(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"MANAGER", "CASHIER", "WAITER", "KITCHEN", "WAREHOUSE"})
  void onlyTheOwnerChangesTheProfile(String role) throws Exception {
    var person = member(role, shop.store1(), shop.store2());
    assertThat(call(put("/api/v1/logo"), person, logo(null)).getStatus()).isEqualTo(403);
    assertThat(saveStore(person, store("X", ADDRESS, null, version())).getStatus()).isEqualTo(403);
  }

  @Test
  void anotherShopsOwnerIsKeptOut() throws Exception {
    var stranger = openShop().owner();
    assertThat(call(put("/api/v1/logo"), stranger, logo(null)).getStatus()).isEqualTo(403);
    assertThat(saveStore(stranger, store("X", null, null, 0)).getStatus()).isEqualTo(403);
  }

  @Test
  void keepsAddressAndPhoneAsTypedAndAuditsBothValues() throws Exception {
    var wanted = store("CH", "  " + ADDRESS + " ", "(028) 3822 1234", version());
    var saved = saveStore(shop.owner(), wanted);
    assertThat(saved.getStatus()).as(saved.getContentAsString()).isEqualTo(200);
    assertThat(saveStore(shop.owner(), wanted).getStatus()).isEqualTo(200); // gửi lại bản cũ

    var now = read("/api/v1/stores/" + shop.store1(), shop.owner());
    assertThat(JsonPath.<String>read(now, "$.address")).isEqualTo(ADDRESS);
    assertThat(JsonPath.<String>read(now, "$.phone")).isEqualTo("(028) 3822 1234");
    assertThat(audited("STORE_ADDRESS_CHANGED")).isEqualTo(1);
    assertThat(audited("STORE_PHONE_CHANGED")).isEqualTo(1);

    ok(put("/api/v1/stores/" + shop.store1()), shop.owner(), store("CH", " ", null, version()));
    var cleared = read("/api/v1/stores/" + shop.store1(), shop.owner());
    assertThat(JsonPath.<String>read(cleared, "$.address")).isNull();
    assertThat(JsonPath.<String>read(cleared, "$.phone")).isNull();
    assertThat(audited("STORE_PHONE_CHANGED")).isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"", "0901", "090 123 456a", "1234567890123456", "0901234567\\n1", "++84901234567"})
  void refusesPhonesNobodyCanCall(String phone) throws Exception {
    assertThat(
            refusal(
                put("/api/v1/stores/" + shop.store1()),
                shop.owner(),
                store("CH", null, phone, version())))
        .isEqualTo("400 VALIDATION_FAILED");
  }

  @Test
  void refusesAddressesThatBreakTheReceipt() throws Exception {
    for (var address : new String[] {"a".repeat(201), "12 Nguyễn Trãi\\nQuận 1"}) {
      assertThat(
              refusal(
                  put("/api/v1/stores/" + shop.store1()),
                  shop.owner(),
                  store("CH", address, null, version())))
          .isEqualTo("400 VALIDATION_FAILED");
    }
  }

  @Test
  void anOldPageCannotWipeTheAddress() throws Exception {
    ok(
        put("/api/v1/stores/" + shop.store1()),
        shop.owner(),
        store("CH", ADDRESS, "0901234567", version()));
    assertThat(
            refusal(
                put("/api/v1/stores/" + shop.store1()), shop.owner(), "{\"name\": \"Tên mới\"}"))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThat(
            JsonPath.<String>read(
                read("/api/v1/stores/" + shop.store1(), shop.owner()), "$.address"))
        .isEqualTo(ADDRESS);
  }

  @Test
  void twoOwnersSavingTogetherDoNotOverwriteEachOther() throws Exception {
    int version = version();
    var results =
        overlap(
            "store",
            shop.store1(),
            () -> saveStore(shop.owner(), store("CH", "Địa chỉ A", null, version)).getStatus(),
            () -> saveStore(shop.owner(), store("CH", "Địa chỉ B", null, version)).getStatus());
    assertThat(results).containsExactlyInAnyOrder(200, 409);
  }
}
