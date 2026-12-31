package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/TEN-16-tro-ly-dung-quan, AC6. */
class SetupProgressIT extends ShopIT {
  private static final String PATH = "/api/v1/setup-progress";

  @Test
  void theOwnerSeesOnlyTheirOwnSteps() throws Exception {
    assertThat(JsonPath.<List<String>>read(read(PATH, shop.owner()), "$.reached")).isEmpty();
    addItem("Phở", 50_000);
    assertThat(JsonPath.<List<String>>read(read(PATH, shop.owner()), "$.reached"))
        .containsExactly("MENU_ADDED");
    for (var role : List.of("MANAGER", "CASHIER", "WAITER")) {
      assertThat(status(get(PATH), member(role, shop.store1()), null)).isEqualTo(403);
    }
    shop = openShop();
    assertThat(JsonPath.<List<String>>read(read(PATH, shop.owner()), "$.reached")).isEmpty();
  }
}
