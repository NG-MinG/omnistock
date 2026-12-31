package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.omnistock.ShopIT;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.stock.StockHolds;

/** docs/specs/INV-9. */
class ShortageIT extends ShopIT {
  @Autowired private MenuQuotes menu;
  @Autowired private StockHolds holds;

  UUID beef;
  UUID extraBeef;
  UUID extras;
  UUID pho;

  @BeforeEach
  void phoNeedsBeef() throws Exception {
    beef = stockItem("Thịt bò");
    extras = UUID.randomUUID();
    extraBeef = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + extras),
        shop.owner(),
        """
        {"name": "Thêm", "minSelect": 0, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Thêm bò", "price": 20000}]}\
        """
            .formatted(extraBeef));
    pho = addItem("Phở", 50_000);
    recipe(pho, "ITEM", beef, 100);
    recipe(extraBeef, "OPTION", beef, 300);
  }

  @Test
  void theBookStopsGuestsOnlyWhenTheShopAsksForIt() throws Exception {
    receive(beef, 250);
    sell(pho, 2);
    guestOrders(pho);

    setting("SOLD_OUT_BY_STOCK", 1);
    assertThat(forGuest(pho).soldOut()).isTrue();
    refusesGuest(pho);
    assertThat(this.<Boolean>staffSee(pho, "shortOfStock")).isTrue();
    assertThat(this.<Boolean>staffSee(pho, "soldOut")).isFalse();
    sell(pho, 1);

    receive(beef, 150);
    assertThat(forGuest(pho).soldOut()).as("còn đúng một phần").isFalse();
    guestOrders(pho);
  }

  @Test
  void whatNobodyEverRecordedIsNotCalledOut() throws Exception {
    setting("SOLD_OUT_BY_STOCK", 1);
    sell(pho, 3);
    guestOrders(pho);
    receive(beef, 100);
    assertThat(forGuest(pho).soldOut()).as("nhập rồi mà sổ vẫn âm").isTrue();
  }

  @Test
  void optionsAndCombosFollowWhatTheyAreMadeOf() throws Exception {
    setting("SOLD_OUT_BY_STOCK", 1);
    var combo = combo(pho);
    receive(beef, 200);
    assertThat(forGuest(pho).soldOut()).isFalse();
    assertThat(forGuest(combo).soldOut()).isFalse();
    var option = guestMenu(shop.store1()).optionGroups().getFirst().options().getFirst();
    assertThat(option.soldOut()).as("thêm bò cần 300").isTrue();
    refusesGuest(combo, extraBeef);
    sell(combo, 1, extraBeef);
    assertThat(forGuest(combo).soldOut()).isTrue();
    refusesGuest(combo);
  }

  @Test
  void stockKeptForWebOrdersIsNotLeftForOthers() throws Exception {
    setting("SOLD_OUT_BY_STOCK", 1);
    receive(beef, 150);
    var order = UUID.randomUUID();
    inTenant(
        shop.id(),
        () ->
            holds.hold(
                shop.store1(),
                order,
                Instant.now().plusSeconds(600),
                List.of(new StockHolds.Wanted(pho, 1))));
    refusesGuest(pho);
    inTenant(
        shop.id(),
        () -> {
          holds.holdUntil(order, Instant.now().minusSeconds(1));
          return order;
        });
    guestOrders(pho);
  }

  @Test
  void otherStoresKeepSellingAndTheMenuReadStaysFlat() throws Exception {
    setting("SOLD_OUT_BY_STOCK", 1);
    receive(beef, 50);
    assertThat(forGuest(pho).soldOut()).isTrue();
    assertThat(item(guestMenu(shop.store2()), pho).soldOut()).isFalse();

    long before = statementsFor(() -> read(inStore("/menu"), shop.owner()));
    for (int i = 0; i < 5; i++) {
      var stock = stockItem("Nguyên liệu " + i);
      recipe(addItem("Món " + i, 10_000), "ITEM", stock, 10);
      receive(stock, 5);
    }
    assertThat(statementsFor(() -> read(inStore("/menu"), shop.owner()))).isEqualTo(before);
  }

  private UUID stockItem(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}".formatted(name));
    return id;
  }

  private void recipe(UUID target, String kind, UUID item, long quantity) throws Exception {
    ok(
        put("/api/v1/recipes/" + target),
        shop.owner(),
        "{\"target\": \"%s\", \"version\": %s, \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": %d}]}"
            .formatted(kind, kind.equals("ITEM") ? 0 : null, item, quantity));
  }

  private UUID combo(UUID part) throws Exception {
    var category = JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.categories[0].id");
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Combo", "price": 75000, "position": 0, "active": true,
         "optionGroupIds": ["%s"], "parts": [{"itemId": "%s", "quantity": 2}]}\
        """
            .formatted(category, extras, part));
    return id;
  }

  private void receive(UUID item, long quantity) throws Exception {
    ok(
        put(inStore("/stock-documents/" + UUID.randomUUID())),
        shop.owner(),
        "{\"kind\": \"RECEIPT\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": %d}]}"
            .formatted(item, quantity));
  }

  private void sell(UUID item, int quantity, UUID... options) throws Exception {
    var chosen = List.of(options).stream().map(o -> "\"" + o + "\"").toList();
    ok(
        put(inStore("/takeaways/" + UUID.randomUUID())),
        shop.owner(),
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": [%s]}]}"
            .formatted(item, quantity, String.join(",", chosen)));
  }

  private GuestMenu guestMenu(UUID store) {
    return inTenant(shop.id(), () -> menu.forGuests(store, SalesChannel.DIRECT));
  }

  private GuestMenu.GuestItem forGuest(UUID id) {
    return item(guestMenu(shop.store1()), id);
  }

  private static GuestMenu.GuestItem item(GuestMenu menu, UUID id) {
    return menu.categories().stream()
        .flatMap(c -> c.items().stream())
        .filter(i -> i.id().equals(id))
        .findFirst()
        .orElseThrow();
  }

  private void guestOrders(UUID item, UUID... options) {
    var wanted = List.of(new MenuQuotes.Choice(item, List.of(options)));
    inTenant(shop.id(), () -> menu.quoteForGuests(shop.store1(), SalesChannel.DIRECT, wanted));
  }

  private void refusesGuest(UUID item, UUID... options) {
    assertThatThrownBy(() -> guestOrders(item, options)).hasMessageContaining("đã hết");
  }

  private <T> T staffSee(UUID item, String field) throws Exception {
    return JsonPath.<List<T>>read(
            read(inStore("/menu"), shop.owner()),
            "$.categories[*].items[?(@.id == '%s')].%s".formatted(item, field))
        .getFirst();
  }
}
