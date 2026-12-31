package vn.omnistock.webshop.internal;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import vn.omnistock.webshop.internal.WebShop.Place;

/**
 * TrackAsia, API v2. Khóa và địa chỉ nằm trong URL theo cách của họ, nên ở đây không ghi log URL và
 * không giữ lại lỗi gốc của HttpClient.
 */
@Component
class TrackAsiaMaps implements MapProvider {
  private static final Duration CONNECT = Duration.ofSeconds(1);
  private static final long ANSWER_SECONDS = 3;
  private static final long MOST_BYTES = 512 * 1024;
  private static final int MOST_RESULTS = 5;
  private static final int LONGEST_LABEL = 200;

  private final MapProperties properties;
  private final JsonMapper json;
  private final HttpClient http =
      HttpClient.newBuilder()
          .connectTimeout(CONNECT)
          .followRedirects(HttpClient.Redirect.NEVER)
          .build();

  TrackAsiaMaps(MapProperties properties, JsonMapper json) {
    this.properties = properties;
    this.json = json;
  }

  @Override
  public String name() {
    return "TrackAsia";
  }

  @Override
  public List<Suggestion> search(String text) {
    var seen = new HashSet<String>(); // hai dòng giống hệt nhau thì khách không biết chọn dòng nào
    return ask(
            "/api/v2/place/autocomplete/json",
            Map.of("input", text, "size", String.valueOf(MOST_RESULTS), "new_admin", "true"))
        .map(answer ->
            answer
                .path("predictions")
                .valueStream()
                .map(p -> new Suggestion(p.path("place_id").asString(""), label(p)))
                .filter(s -> !s.id().isBlank() && !s.label().isBlank())
                .filter(s -> seen.add(s.label()))
                .limit(MOST_RESULTS)
                .toList())
        .orElseGet(List::of);
  }

  @Override
  public Optional<Place> locate(String id) {
    return ask("/api/v2/place/details/json", Map.of("place_id", id, "new_admin", "true"))
        .map(answer -> {
          var found = answer.path("result");
          var at = found.path("geometry").path("location");
          var label = label(found);
          if (!at.path("lat").isNumber() || !at.path("lng").isNumber() || label.isBlank()) {
            throw new MapUnavailableException("thiếu tọa độ");
          }
          return new Place(label, region(found), micro(at.path("lat")), micro(at.path("lng")));
        });
  }

  @Override
  public Optional<Integer> distance(Place from, Place to) {
    return ask(
            "/route/v2/directions/json",
            Map.of("origin", point(from), "destination", point(to), "mode", "motorcycling"))
        .filter(answer -> !answer.path("routes").isEmpty())
        .map(answer -> {
          var legs = answer.path("routes").path(0).path("legs");
          var metres = legs.path(0).path("distance").path("value");
          if (legs.size() != 1 || !metres.isNumber() || !metres.canConvertToInt()) {
            throw new MapUnavailableException("thiếu quãng đường");
          }
          return metres.asInt();
        });
  }

  /** Trống: họ hiểu câu hỏi nhưng không có kết quả, hoặc mã địa chỉ sai. */
  private Optional<JsonNode> ask(String path, Map<String, String> query) {
    var response = send(path, query);
    int status = response.statusCode();
    if (status != 200 && status != 400) { // 401 sai khóa, 429 hết lượt, 5xx: lỗi phía mình hoặc họ
      throw new MapUnavailableException("HTTP " + status);
    }
    var answer = parse(response.body());
    return switch (answer.path("status").asString("")) {
      case "OK" -> Optional.of(answer);
      case "ZERO_RESULTS", "INVALID_REQUEST", "NOT_FOUND" -> Optional.empty();
      default -> throw new MapUnavailableException("trạng thái lạ, HTTP " + status);
    };
  }

  private HttpResponse<String> send(String path, Map<String, String> query) {
    var parameters =
        query.entrySet().stream()
            .map(e -> e.getKey() + "=" + encode(e.getValue()))
            .collect(Collectors.joining("&"));
    var address =
        URI.create(
            properties.endpoint() + path + "?" + parameters + "&key=" + encode(properties.key()));
    var sent =
        http.sendAsync(
            HttpRequest.newBuilder(address).build(),
            BodyHandlers.limiting(BodyHandlers.ofString(StandardCharsets.UTF_8), MOST_BYTES));
    try {
      return sent.get(ANSWER_SECONDS, TimeUnit.SECONDS); // tính cả lúc tải nội dung
    } catch (TimeoutException e) {
      sent.cancel(true);
      throw new MapUnavailableException("quá giờ");
    } catch (ExecutionException e) {
      throw new MapUnavailableException("lỗi mạng");
    } catch (InterruptedException e) {
      sent.cancel(true);
      Thread.currentThread().interrupt();
      throw new MapUnavailableException("bị ngắt");
    }
  }

  private JsonNode parse(String body) {
    try {
      return json.readTree(body);
    } catch (JacksonException e) {
      throw new MapUnavailableException("nội dung không đọc được");
    }
  }

  /**
   * Tên rồi tới địa chỉ. Với sân bay, chợ, tòa nhà, {@code formatted_address} chỉ có đường, phường;
   * với số nhà thì nó đã mở đầu bằng chính tên đó.
   */
  private static String label(JsonNode found) {
    var name = oneLine(found.path("name"));
    var address = oneLine(found.path("formatted_address"));
    if (address.isEmpty()) {
      return "";
    }
    boolean named = address.regionMatches(true, 0, name, 0, name.length());
    var label = named ? address : name + ", " + address;
    return label.length() > LONGEST_LABEL ? label.substring(0, LONGEST_LABEL) : label;
  }

  private static String oneLine(JsonNode text) {
    return text.asString("").replaceAll("\\s+", " ").strip();
  }

  private static String region(JsonNode found) {
    return found
        .path("address_components")
        .valueStream()
        .filter(c ->
            c.path("types")
                .valueStream()
                .anyMatch(t -> t.asString("").equals("administrative_area_level_1")))
        .map(c -> c.path("long_name").asString(""))
        .findFirst()
        .orElse("");
  }

  private static int micro(JsonNode degrees) {
    return Math.toIntExact(Math.round(degrees.asDouble() * Place.PER_DEGREE));
  }

  private static String point(Place place) {
    return degrees(place.latitude()) + "," + degrees(place.longitude());
  }

  private static String degrees(int micro) {
    return "%d.%06d".formatted(micro / Place.PER_DEGREE, micro % Place.PER_DEGREE);
  }

  private static String encode(String text) {
    return URLEncoder.encode(text, StandardCharsets.UTF_8);
  }
}
