package vn.omnistock.tenancy.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.ConfigProblem;
import vn.omnistock.tenancy.CurrentUser;

/** Mọi phần cấu hình các module đã khai báo. */
@Component
class ConfigBook {
  private final Map<ConfigKey, ConfigPart<?>> parts = new EnumMap<>(ConfigKey.class);
  private final JsonMapper json;

  ConfigBook(List<ConfigParts> modules, JsonMapper json) {
    this.json = json;
    for (var part : modules.stream().flatMap(m -> m.all().stream()).toList()) {
      if (parts.put(part.key(), part) != null) {
        throw new IllegalStateException("Hai module cùng khai báo phần " + part.key());
      }
    }
  }

  /** Một thay đổi sắp làm: đã biết giá trị bây giờ và giá trị sẽ có. */
  record Plan<T>(
      ConfigPart<T> part, @Nullable UUID storeId, T now, T wanted, List<String> skipped) {
    boolean same() {
      return now.equals(wanted);
    }

    List<ConfigLine> lines() {
      return part.lines(now, wanted);
    }

    @Nullable ConfigProblem problem() {
      return part.problem(now, wanted);
    }

    void apply(CurrentUser user) {
      if (!same()) {
        part.apply(user, storeId, wanted);
      }
    }
  }

  ConfigPart<?> part(ConfigKey key) {
    return Objects.requireNonNull(parts.get(key), key::name);
  }

  List<ConfigLine> lines(ConfigVersion version) {
    return lines(part(version.part()), version);
  }

  private <T> List<ConfigLine> lines(ConfigPart<T> part, ConfigVersion version) {
    return part.lines(
        json.readValue(version.before(), part.type()),
        json.readValue(version.after(), part.type()));
  }

  Plan<?> restoring(ConfigVersion version, List<String> keep) {
    return restoring(part(version.part()), version, keep);
  }

  private <T> Plan<T> restoring(ConfigPart<T> part, ConfigVersion version, List<String> keep) {
    var storeId = version.storeId();
    var now = part.read(storeId);
    var old = json.readValue(version.before(), part.type());
    var usable = part.restored(storeId, now, old, keep);
    return new Plan<>(part, storeId, now, usable.value(), usable.skipped());
  }

  Plan<?> copying(ConfigKey key, UUID from, UUID to) {
    return copying(part(key), from, to);
  }

  private static <T> Plan<T> copying(ConfigPart<T> part, UUID from, UUID to) {
    var now = part.read(to);
    var usable = part.restored(to, now, part.copied(part.read(from), now), List.of());
    return new Plan<>(part, to, now, usable.value(), usable.skipped());
  }

  /** Dấu của những giá trị người dùng đã xem, để biết có ai đổi xen vào giữa không. */
  String stamp(Object seen) {
    try {
      var hash =
          MessageDigest.getInstance("SHA-256")
              .digest(json.writeValueAsString(seen).getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  static BusinessException changed() {
    return BusinessException.conflict(
        "CONFIG_CHANGED", "Có người vừa đổi phần này. Xem lại chỗ khác nhau rồi làm tiếp");
  }
}
