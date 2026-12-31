package vn.omnistock.printing.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/PRN-3. */
class PrintLayoutIT extends ShopIT {
  private static final String THANKS =
      """
      {"type": "TEXT", "text": "Cảm ơn {{customer.name}}", "align": "CENTER", "size": "LARGE",
       "bold": true}\
      """;

  private UUID manager = UUID.randomUUID();

  @BeforeEach
  void aManager() throws Exception {
    manager = member("MANAGER", shop.store1());
  }

  @Test
  void aStoreThatNeverChangedPrintsTheStandardLayout() throws Exception {
    var list = read(inStore("/print-templates"), manager);
    assertThat(types(list, "$[?(@.kind=='BILL')].layout[*].type"))
        .isEqualTo(types(list, "$[?(@.kind=='BILL')].standard[*]"))
        .startsWith("LOGO", "SHOP")
        .endsWith("CASHIER", "FOOTER");
    assertThat(types(list, "$[?(@.kind=='SHIFT')].layout[*]")).isEmpty();
    assertThat(types(list, "$[?(@.kind=='BILL')].variables[*]")).contains("order.total");
  }

  /** Mẫu đã tắt dòng từ trước khi có bố cục. */
  @Test
  void linesHiddenBeforeStayHidden() throws Exception {
    var saved = ok(put(path("BILL")), manager, old("MM58", 0, "LOGO", "CUSTOMER"));
    assertThat(types(saved, "$.layout[*].type")).hasSize(11).doesNotContain("LOGO", "CUSTOMER");
    assertThat(own()).as("vẫn là bố cục có sẵn").isZero();
  }

  @Test
  void aLayoutIsKeptInOrderAndOldPagesDoNotWipeIt() throws Exception {
    var bill = standard("BILL").replace(block("LOGO"), THANKS);
    var saved = ok(put(path("BILL")), manager, layout(bill, 0));
    assertThat(types(saved, "$.layout[*].type")).startsWith("TEXT", "SHOP").doesNotContain("LOGO");
    assertThat(JsonPath.<String>read(saved, "$.layout[0].text"))
        .isEqualTo("Cảm ơn {{customer.name}}");
    assertThat(types(saved, "$.hidden[*]")).containsExactly("LOGO");
    assertThat(own()).isEqualTo(1);

    var after = ok(put(path("BILL")), manager, old("A5", 1));
    assertThat(JsonPath.<String>read(after, "$.paper")).isEqualTo("A5");
    assertThat(types(after, "$.layout[*].type")).startsWith("TEXT", "SHOP");

    ok(put(path("BILL")), manager, layout(standard("BILL"), 2));
    assertThat(own()).as("về mặc định").isZero();
  }

  @Test
  void aBadLayoutLeavesTheOldOne() throws Exception {
    var good = standard("RECEIPT").replace(block("LOGO"), THANKS);
    ok(put(path("RECEIPT")), manager, layout(good, 0));
    for (var gone : List.of("GOODS", "SUMS", "PAID", "TITLE", "SHOP", "PRINTED_AT", "INVOICE_QR")) {
      var less = good.replace(block(gone) + ",", "");
      assertThat(refusal(put(path("RECEIPT")), shop.owner(), layout(less, 1)))
          .as(gone)
          .isEqualTo("400 LAYOUT_INVALID");
    }
    var swapped =
        good.replace(block("GOODS"), "#")
            .replace(block("PAID"), block("GOODS"))
            .replace("#", block("PAID"));
    assertThat(refusal(put(path("RECEIPT")), shop.owner(), layout(swapped, 1)))
        .isEqualTo("400 LAYOUT_INVALID");
    var odd = good.replace("customer.name", "quote.title");
    assertThat(refusal(put(path("RECEIPT")), shop.owner(), layout(odd, 1)))
        .isEqualTo("400 VARIABLE_UNKNOWN");
    var html = good.replace("\"TEXT\"", "\"HTML\"");
    assertThat(status(put(path("RECEIPT")), shop.owner(), layout(html, 1))).isEqualTo(400);
    var many = Stream.generate(() -> block("SPACE")).limit(41).collect(Collectors.joining(","));
    assertThat(status(put(path("RECEIPT")), shop.owner(), layout(many, 1))).isEqualTo(400);
    var none = layout("null", 1);
    assertThat(status(put(path("RECEIPT")), shop.owner(), none)).isEqualTo(400);
    assertThat(refusal(put(path("SHIFT")), shop.owner(), layout(block("SHOP"), 0)))
        .isEqualTo("400 LAYOUT_INVALID");
    var now = read(inStore("/print-templates"), manager);
    assertThat(types(now, "$[?(@.kind=='RECEIPT')].layout[*].type")).startsWith("TEXT", "SHOP");
  }

  @Test
  void onlyTheOwnerPutsALongNumberOnPaper() throws Exception {
    var bank = standard("BILL").replace(block("LOGO"), line("STK 0123 456 789"));
    assertThat(refusal(put(path("BILL")), manager, layout(bank, 0)))
        .isEqualTo("403 LONG_NUMBER_OWNER_ONLY");
    ok(put(path("BILL")), shop.owner(), layout(bank, 0));
    var kept = bank.replace(block("ADDRESS"), line("Hẹn gặp lại"));
    ok(put(path("BILL")), manager, layout(kept, 1));
    var other = kept.replace("0123 456 789", "0999 999 999");
    assertThat(refusal(put(path("BILL")), manager, layout(other, 2)))
        .isEqualTo("403 LONG_NUMBER_OWNER_ONLY");

    asAdmin()
        .sql("update store set phone = '0912345678' where id = ?")
        .param(shop.store1())
        .update();
    var phone = standard("QUOTE").replace(block("LOGO"), line("Zalo 0912 345 678"));
    ok(put(path("QUOTE")), manager, layout(phone, 0));
  }

  @Test
  void everyChangeIsLoggedOnceWithBeforeAndAfter() throws Exception {
    var bill = layout(standard("BILL").replace(block("LOGO"), THANKS), 0);
    ok(put(path("BILL")), manager, bill);
    ok(put(path("BILL")), manager, bill);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where action = 'PRINT_TEMPLATE_CHANGED'"
                            + " and payload->'layoutBefore'->0->>'type' = 'LOGO'"
                            + " and payload->'layout'->0->>'text' like 'Cảm ơn%'")))
        .isEqualTo(1);
    assertThat(refusal(put(path("BILL")), shop.owner(), layout(standard("BILL"), 0)))
        .isEqualTo("409 EDIT_CONFLICT");
  }

  @Test
  void othersCannotReadOrChangeIt() throws Exception {
    var bill = layout(standard("BILL").replace(block("LOGO"), THANKS), 0);
    for (var role : List.of("CASHIER", "WAITER", "WAREHOUSE")) {
      assertThat(status(put(path("BILL")), member(role, shop.store1()), bill)).isEqualTo(403);
    }
    var elsewhere = member("MANAGER", shop.store2());
    assertThat(status(put(path("BILL")), elsewhere, bill)).isEqualTo(404);
    var store = inStore("/print-templates");
    var stranger = openShop();
    shop = stranger;
    assertThat(status(get(store), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(store + "/BILL"), shop.owner(), bill)).isEqualTo(404);
  }

  // ---

  private String path(String kind) {
    return inStore("/print-templates/" + kind);
  }

  private long own() {
    return inTenant(shop.id(), () -> count("print_template where layout is not null"));
  }

  private static List<String> types(String json, String path) {
    return JsonPath.read(json, path);
  }

  private String standard(String kind) throws Exception {
    var list = read(inStore("/print-templates"), manager);
    return types(list, "$[?(@.kind=='" + kind + "')].standard[*]").stream()
        .map(PrintLayoutIT::block)
        .collect(Collectors.joining(","));
  }

  private static String block(String type) {
    return "{\"type\": \"" + type + "\"}";
  }

  private static String line(String text) {
    return "{\"type\": \"TEXT\", \"text\": \"" + text + "\"}";
  }

  private static String layout(String blocks, int version) {
    return "{\"paper\": \"MM80\", \"version\": %d, \"hidden\": [], \"layout\": [%s]}"
        .formatted(version, blocks);
  }

  private static String old(String paper, int version, String... hidden) {
    return "{\"paper\": \"%s\", \"version\": %d, \"hidden\": [%s]}"
        .formatted(
            paper,
            version,
            Stream.of(hidden).map(h -> "\"" + h + "\"").collect(Collectors.joining(",")));
  }
}
