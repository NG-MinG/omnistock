package vn.omnistock.risk.internal;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;

/**
 * Trải nội dung một dòng nhật ký thành các trường trước và sau. Chỉ trả những gì có trong {@link
 * AuditField}; mã định danh không có tên đi kèm thì bỏ, vì người đọc không hiểu.
 */
final class AuditDetails {
  record Change(
      AuditField field,
      /* Thuộc về phần nào, như "Đỏ, L" của giá một biến thể. */ @Nullable String of,
      @Nullable String from,
      @Nullable String to) {}

  record Names(Map<UUID, String> people, Map<UUID, String> stores) {}

  private static final Pattern ID =
      Pattern.compile("\\p{XDigit}{8}-(\\p{XDigit}{4}-){3}\\p{XDigit}{12}");
  private static final Set<String> PEOPLE =
      Set.of("user", "cashier", "requestedBy", "createdBy", "sentBy");
  private static final Map<String, String> STORES =
      Map.of(
          "stores",
          "stores",
          "storeIds",
          "stores",
          "fromStoreId",
          "fromStore",
          "toStoreId",
          "toStore");

  /** Phần gọi tên dòng này: đã nằm ở {@link #subject}, không lặp lại trong danh sách. */
  private static final Set<String> SUBJECTS =
      Set.of("name", "email", "drawer", "table", "code", "serial");

  private final AuditAction action;
  private final JsonNode payload;
  private final Names names;
  private final List<Change> changes = new ArrayList<>();

  AuditDetails(AuditAction action, JsonNode payload, Names names) {
    this.action = action;
    this.payload = payload;
    this.names = names;
  }

  /** Người được nhắc tới trong nội dung, để hỏi tên một lần cho cả trang. */
  static Stream<UUID> people(JsonNode payload) {
    return PEOPLE.stream().map(payload::path).map(AuditDetails::id).filter(Objects::nonNull);
  }

  static @Nullable UUID id(JsonNode node) {
    return node.isString() && ID.matcher(node.asString()).matches()
        ? UUID.fromString(node.asString())
        : null;
  }

  /** Món, bàn, người mà việc này làm tới. */
  @Nullable String subject() {
    if (action == AuditAction.OTHER) {
      return null;
    }
    var user = id(payload.path("user"));
    if (user != null) {
      return names.people().get(user);
    }
    return Stream.of(payload, payload.path("to"), payload.path("from"), payload.path("spec"))
        .flatMap(n -> Stream.of("name", "email", "drawer", "table", "code", "serial").map(n::path))
        .map(this::text)
        .filter(Objects::nonNull)
        .findFirst()
        .orElse(null);
  }

  @Nullable UUID orderId() {
    return action == AuditAction.OTHER ? null : id(payload.path("orderId"));
  }

  @Nullable String storeName() {
    var store = id(payload.path("storeId"));
    if (store == null && action.name().startsWith("STORE_")) {
      store = id(payload.path("id"));
    }
    return action == AuditAction.OTHER || store == null ? null : names.stores().get(store);
  }

  List<Change> changes() {
    if (action == AuditAction.OTHER) {
      return List.of();
    }
    var from = payload.path("from");
    var to = payload.path("to");
    if (from.isObject() || to.isObject()) {
      compare(from, to);
    } else if (action.value() == AuditField.PERIOD) {
      // Từ ngày, tới ngày của một kỳ: một kỳ một ngày vẫn phải hiện.
      changes.add(new Change(AuditField.PERIOD, null, text(from), text(to)));
    } else if (!from.isMissingNode() || !to.isMissingNode()) {
      add(action.value(), null, value("value", from), value("value", to));
    }
    compare(payload.path("none"), payload.path("spec"));
    compare(payload.path("none"), payload.path("content"));
    pairs();
    return List.copyOf(changes);
  }

  /** Các trường ở tầng ngoài, gồm những cặp kiểu {@code creditLimitBefore, creditLimit}. */
  private void pairs() {
    var before = new TreeMap<String, JsonNode>();
    var after = new TreeMap<String, JsonNode>();
    for (var entry : payload.properties()) {
      var key = entry.getKey();
      if (Set.of("from", "to", "spec", "content").contains(key) || SUBJECTS.contains(key)) {
        continue;
      }
      if (key.endsWith("Before") && AuditField.of(key) == null) {
        before.put(cut(key, "Before"), entry.getValue());
      } else if (key.startsWith("from") && payload.has("to" + key.substring(4))) {
        before.put(lower(key.substring(4)), entry.getValue());
      } else if (key.startsWith("to") && payload.has("from" + key.substring(2))) {
        after.put(lower(key.substring(2)), entry.getValue());
      } else if (key.endsWith("From") && payload.has(cut(key, "From") + "To")) {
        before.put(cut(key, "From"), entry.getValue());
      } else if (key.endsWith("To") && payload.has(cut(key, "To") + "From")) {
        after.put(cut(key, "To"), entry.getValue());
      } else {
        after.put(key.endsWith("After") ? cut(key, "After") : key, entry.getValue());
      }
    }
    for (var entry : after.entrySet()) {
      var key = entry.getKey();
      if (key.equals("user") || key.equals("reason") && !action.showsReason()) {
        continue;
      }
      var old = before.get(key);
      leaf(key, old == null ? payload.path("none") : old, entry.getValue());
    }
  }

  private void compare(JsonNode from, JsonNode to) {
    var keys =
        Stream.of(from, to)
            .flatMap(n -> n.properties().stream())
            .map(Map.Entry::getKey)
            .distinct()
            .toList();
    for (var key : keys) {
      var old = from.path(key);
      var now = to.path(key);
      if (old.equals(now)) {
        continue;
      }
      if (old.isObject() || now.isObject()) {
        compare(old, now);
      } else if (isParts(old) || isParts(now)) {
        compareParts(old, now);
      } else if (from.isObject() || !SUBJECTS.contains(key) && !now.isBoolean()) {
        // Vừa tạo thì tên đã là chủ đề, và mọi công tắc đều mới: không kể ra.
        leaf(key, old, now);
      }
    }
  }

  private static boolean isParts(JsonNode node) {
    return node.isArray() && !node.isEmpty() && node.get(0).isObject();
  }

  /** Biến thể, tùy chọn, bậc giá: so từng phần theo mã, để đổi giá một cỡ vẫn thấy được. */
  private void compareParts(JsonNode from, JsonNode to) {
    var old = byIdentity(from);
    var now = byIdentity(to);
    for (var key :
        Stream.concat(old.keySet().stream(), now.keySet().stream()).distinct().toList()) {
      var before = old.getOrDefault(key, payload.path("none"));
      var after = now.getOrDefault(key, payload.path("none"));
      for (var field :
          List.of(
              "price",
              "percent",
              "permille",
              "tenths",
              "minSpent",
              "startsOn",
              "endsOn",
              "active")) {
        var a = value(field, before.path(field));
        var b = value(field, after.path(field));
        if (!Objects.equals(a, b)) {
          add(Objects.requireNonNull(AuditField.of(field)), label(after, before), a, b);
        }
      }
    }
  }

  private static Map<String, JsonNode> byIdentity(JsonNode parts) {
    var found = new LinkedHashMap<String, JsonNode>();
    for (var part : parts) {
      var key =
          Stream.of("id", "itemId", "categoryId", "from", "name")
              .map(part::path)
              .filter(n -> !n.isMissingNode())
              .map(JsonNode::asString)
              .findFirst()
              .orElse("" + found.size());
      found.put(key, part);
    }
    return found;
  }

  private @Nullable String label(JsonNode after, JsonNode before) {
    return Stream.of(after, before)
        .flatMap(
            p -> Stream.of(text(p.path("name")), scalars(p.path("values")), text(p.path("from"))))
        .filter(Objects::nonNull)
        .findFirst()
        .orElse(null);
  }

  private void leaf(String key, JsonNode from, JsonNode to) {
    if (from.equals(to)) {
      return;
    }
    if (isParts(to) && (key.equals("lines") || key.equals("items"))) {
      add(AuditField.LINES, null, null, lines(to));
      return;
    }
    var field = AuditField.of(STORES.getOrDefault(key, key));
    if (field != null) {
      add(field, null, value(key, from), value(key, to));
    }
  }

  private void add(
      AuditField field, @Nullable String of, @Nullable String from, @Nullable String to) {
    if (!Objects.equals(from, to)) {
      changes.add(new Change(field, of, from, to));
    }
  }

  private @Nullable String value(String key, JsonNode node) {
    if (PEOPLE.contains(key)) {
      var person = id(node);
      return person == null ? null : names.people().get(person);
    }
    if (key.equals("received") && node.isArray()) {
      return null; // số lượng của phiếu chuyển kho, không kèm tên hàng thì vô nghĩa
    }
    if (STORES.containsKey(key)) {
      var ids = node.isArray() ? elements(node) : Stream.of(node);
      return joined(ids.map(AuditDetails::id).filter(Objects::nonNull).map(names.stores()::get));
    }
    if (isParts(node)) {
      return joined(elements(node).map(part -> text(part.path("text"))));
    }
    return node.isArray() ? scalars(node) : text(node);
  }

  private @Nullable String lines(JsonNode lines) {
    return joined(
        elements(lines)
            .map(line -> {
              var name = text(line.path("name"));
              var quantity = line.path("quantity");
              return name == null || !quantity.isNumber()
                  ? name
                  : name + " × " + quantity.asString();
            }));
  }

  private @Nullable String scalars(JsonNode array) {
    return joined(elements(array).map(this::text));
  }

  private static Stream<JsonNode> elements(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false);
  }

  private static @Nullable String joined(Stream<@Nullable String> parts) {
    var all = parts.filter(Objects::nonNull).collect(Collectors.joining(", "));
    return all.isEmpty() ? null : all;
  }

  private @Nullable String text(JsonNode node) {
    if (!node.isValueNode() || node.isNull()) {
      return null;
    }
    var text = node.asString();
    return text.isBlank() || ID.matcher(text).find() && !text.contains("@") ? null : text;
  }

  private static String cut(String key, String end) {
    return key.substring(0, key.length() - end.length());
  }

  private static String lower(String key) {
    return key.isEmpty() ? key : Character.toLowerCase(key.charAt(0)) + key.substring(1);
  }
}
