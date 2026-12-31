package vn.omnistock.risk.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** docs/specs/RSK-4 AC11: ghi loại việc mới thì phải thêm vào danh mục. */
class AuditCatalogTest {
  private static final Pattern CALL =
      Pattern.compile("(?:audit|auditLog)\\.record\\(|(?<![.\\w])(?:record|recordChange)\\(");
  private static final Pattern NAME = Pattern.compile("\"([A-Z]+(?:_[A-Z]+)+)\"");

  /** Tên ghép lúc chạy, không đọc được từ một chuỗi trong code. */
  private static final List<String> COMPOSED =
      List.of(
          "MENU_ITEM_CREATED",
          "MENU_ITEM_CHANGED",
          "MENU_CATEGORY_CREATED",
          "MENU_CATEGORY_CHANGED",
          "OPTION_GROUP_CREATED",
          "OPTION_GROUP_CHANGED",
          "PRICE_SCHEDULE_CREATED",
          "PRICE_SCHEDULE_CHANGED",
          "PRICE_GROUP_CREATED",
          "PRICE_GROUP_CHANGED",
          "CUSTOMER_DEBT_CHARGE",
          "CUSTOMER_DEBT_PAID",
          "CUSTOMER_DEBT_RETURNED",
          "CUSTOMER_DEBT_ADJUSTED",
          "DISCOUNT_REQUESTED",
          "DISCOUNT_APPROVED",
          "DISCOUNT_REJECTED",
          "DISCOUNT_REMOVED");

  @Test
  void everyRecordedActionIsInTheCatalogue() throws IOException {
    var written = new TreeSet<>(COMPOSED);
    try (Stream<Path> files = Files.walk(Path.of("src/main/java"))) {
      for (var file : files.filter(f -> f.toString().endsWith(".java")).toList()) {
        var source = Files.readString(file);
        if (source.contains("AuditLog")) {
          written.addAll(namesIn(source));
        }
      }
    }
    var known = new TreeSet<>(Arrays.stream(AuditAction.values()).map(Enum::name).toList());
    known.remove(AuditAction.OTHER.name());
    assertThat(known).containsExactlyElementsOf(written);
  }

  private static List<String> namesIn(String source) {
    var call = CALL.matcher(source);
    var found = new TreeSet<String>();
    while (call.find()) {
      int end = call.end();
      for (int depth = 1; depth > 0 && end < source.length(); end++) {
        depth += source.charAt(end) == '(' ? 1 : source.charAt(end) == ')' ? -1 : 0;
      }
      var name = NAME.matcher(source.substring(call.end(), end));
      while (name.find()) {
        found.add(name.group(1));
      }
    }
    return List.copyOf(found);
  }
}
