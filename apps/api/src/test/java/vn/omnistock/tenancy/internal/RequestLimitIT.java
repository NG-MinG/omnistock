package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import vn.omnistock.ShopIT;
import vn.omnistock.tenancy.PublicCode;

@TestPropertySource(
    properties = {
      "omnistock.limits.user-per-minute=8",
      "omnistock.limits.tenant-per-minute=12",
      "omnistock.limits.accept-per-minute=2",
      "omnistock.limits.map-per-minute=2",
      "omnistock.limits.map-address-per-minute=5",
      "omnistock.limits.address-per-minute=60",
      "omnistock.limits.table-per-minute=8",
      "omnistock.limits.guests-per-minute=12"
    })
class RequestLimitIT extends ShopIT {
  /** Mỗi vòng gọi vượt gấp đôi mức, nên sang phút mới giữa chừng vẫn phải gặp 429. */
  @Test
  void oneUserCannotFloodTheApi() throws Exception {
    assertThat(refusedWithin(18, shop.owner())).isPositive();
    var refused = call(get("/api/v1/menu"), shop.owner(), null);
    if (refused.getStatus() == 429) {
      assertThat(refused.getHeader("Retry-After")).isNotNull();
      assertThat(refused.getContentAsString()).contains("TOO_MANY_REQUESTS");
    }
  }

  @Test
  void manyPeopleTogetherAreHeldToTheShopLimitAndOutsidersDoNotUseItUp() throws Exception {
    for (int i = 0; i < 30; i++) {
      assertThat(status(get("/api/v1/menu"), UUID.randomUUID(), null)).isEqualTo(403);
    }
    assertThat(status(get("/api/v1/menu"), shop.owner(), null)).isEqualTo(200);
    int refused = 0;
    for (int i = 0; i < 6; i++) {
      refused += refusedWithin(5, member("WAITER", shop.store1()));
    }
    assertThat(refused).isPositive();
  }

  @Test
  void invitationCodesCannotBeGuessedQuickly() throws Exception {
    int refused = 0;
    var person = UUID.randomUUID();
    for (int i = 0; i < 6; i++) {
      if (status(post("/api/v1/invitations/accept"), person, "{\"code\": \"sai\"}") == 429) {
        refused++;
      }
    }
    assertThat(refused).isPositive();
  }

  @Test
  void guestsAreHeldPerTableAndPerShopWithoutSlowingStaff() throws Exception {
    assertThat(guestsRefused(18, new PublicCode(shop.id(), PublicCode.newSecret()), "10.0.0.1"))
        .isPositive();
    int refused = 0;
    for (int i = 0; i < 6; i++) {
      var code = new PublicCode(shop.id(), PublicCode.newSecret());
      refused += guestsRefused(5, code, "10.0.0.2");
    }
    assertThat(refused).isPositive();
    assertThat(status(get("/api/v1/menu"), shop.owner(), null)).isEqualTo(200);
  }

  @Test
  void oneAddressCannotTryCodesForever() throws Exception {
    int refused = 0;
    for (int i = 0; i < 125; i++) {
      var guess = new PublicCode(UUID.randomUUID(), PublicCode.newSecret());
      refused += guestsRefused(1, guess, "10.0.0.3");
    }
    assertThat(refused).isPositive();
  }

  /** Mỗi lượt hỏi bản đồ tốn tiền; đổi khóa điện thoại không né được mức của địa chỉ mạng. */
  @Test
  void mapQuestionsAreHeldPerPhoneAndPerAddress() throws Exception {
    var phone = UUID.randomUUID().toString();
    assertThat(mapQuestionsRefused(6, () -> phone, "10.0.0.4")).isPositive();
    assertThat(mapQuestionsRefused(12, () -> UUID.randomUUID().toString(), "10.0.0.5"))
        .isPositive();
  }

  private int mapQuestionsRefused(int requests, Supplier<String> phone, String address)
      throws Exception {
    int refused = 0;
    for (int i = 0; i < requests; i++) {
      var response =
          mvc.perform(
                  post(i % 2 == 0
                          ? "/api/v1/public/shop/places"
                          : "/api/v1/public/shop/delivery-quotes")
                      .contentType(MediaType.APPLICATION_JSON)
                      .content("{\"text\": \"Lê Lợi\", \"placeId\": \"a\"}")
                      .header(
                          "X-Shop-Code",
                          new PublicCode(UUID.randomUUID(), PublicCode.newSecret()).text())
                      .header("X-Guest-Key", phone.get())
                      .with(r -> {
                        r.setRemoteAddr(address);
                        return r;
                      }))
              .andReturn()
              .getResponse();
      if (response.getStatus() == 429) {
        refused++;
      }
    }
    return refused;
  }

  private int guestsRefused(int requests, PublicCode code, String address) throws Exception {
    int refused = 0;
    for (int i = 0; i < requests; i++) {
      var response =
          mvc.perform(
                  get("/api/v1/public/table")
                      .header("X-Table-Code", code.text())
                      .header("X-Guest-Key", UUID.randomUUID())
                      .with(r -> {
                        r.setRemoteAddr(address);
                        return r;
                      }))
              .andReturn()
              .getResponse();
      if (response.getStatus() == 429) {
        refused++;
      }
    }
    return refused;
  }

  private int refusedWithin(int requests, UUID person) throws Exception {
    int refused = 0;
    for (int i = 0; i < requests; i++) {
      if (status(get("/api/v1/menu"), person, null) == 429) {
        refused++;
      }
    }
    return refused;
  }
}
